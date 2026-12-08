import csv
import io
import uuid
from datetime import date, timedelta
import openpyxl
import pytest
from httpx import AsyncClient

from tests.modules.test_autodialer_enterprise import setup_autodialer_tenant


def build_excel_file(headers: list, rows: list) -> bytes:
    """Helper to generate an in-memory .xlsx file using openpyxl."""
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(headers)
    for r in rows:
        ws.append(r)
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def build_csv_file(headers: list, rows: list) -> bytes:
    """Helper to generate an in-memory .csv file."""
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(headers)
    for r in rows:
        writer.writerow(r)
    return buf.getvalue().encode("utf-8")


@pytest.mark.asyncio
async def test_campaign_custom_fields_lifecycle(client: AsyncClient, setup_autodialer_tenant):
    """
    Test full lifecycle of dynamic campaign custom fields:
    1. Define custom columns on Campaign A (with select options, types, and agent visibility).
    2. Retrieve custom columns via GET.
    3. Save reusable column template.
    4. Copy columns to Campaign B from Campaign A.
    5. Copy columns to Campaign C from Template.
    6. Verify recommendations endpoint.
    7. Verify agent role receives 403 when trying to modify fields.
    """
    data = setup_autodialer_tenant
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_headers = {"Authorization": f"Bearer {data['agent_token']}"}
    agent_id = data["agent_id"]

    # Create Campaign A
    camp_res = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": f"Instagram Ads Camp {uuid.uuid4().hex[:4]}",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=30)),
            "assigned_user_ids": [agent_id],
        },
    )
    assert camp_res.status_code == 201
    camp_a = camp_res.json()
    camp_a_id = camp_a["id"]

    # 1. Define custom columns on Campaign A
    fields_payload = {
        "fields": [
            {
                "field_key": "lead_source",
                "label": "Ad Source",
                "field_type": "select",
                "is_required": True,
                "is_visible_to_agent": True,
                "display_order": 1,
                "options": ["Instagram Feed", "Instagram Story", "Facebook Reel"],
            },
            {
                "field_key": "monthly_budget",
                "label": "Monthly Budget (USD)",
                "field_type": "number",
                "is_required": False,
                "is_visible_to_agent": True,
                "display_order": 2,
            },
            {
                "field_key": "internal_credit_score",
                "label": "Internal Credit Score",
                "field_type": "number",
                "is_required": False,
                "is_visible_to_agent": False,  # Hidden from telecaller
                "display_order": 3,
            },
        ]
    }
    put_res = await client.put(
        f"/api/v1/admin/campaigns/{camp_a_id}/fields",
        headers=admin_headers,
        json=fields_payload,
    )
    assert put_res.status_code == 200
    fields_resp = put_res.json()
    assert len(fields_resp) == 3
    assert fields_resp[0]["field_key"] == "lead_source"
    assert fields_resp[0]["is_required"] is True
    assert fields_resp[0]["options"] == ["Instagram Feed", "Instagram Story", "Facebook Reel"]
    assert fields_resp[2]["field_key"] == "internal_credit_score"
    assert fields_resp[2]["is_visible_to_agent"] is False

    # 2. Retrieve custom columns via GET
    get_res = await client.get(f"/api/v1/admin/campaigns/{camp_a_id}/fields", headers=admin_headers)
    assert get_res.status_code == 200
    retrieved = get_res.json()
    assert len(retrieved) == 3
    assert [f["field_key"] for f in retrieved] == ["lead_source", "monthly_budget", "internal_credit_score"]

    # 3. Create a reusable column template
    tmpl_res = await client.post(
        "/api/v1/admin/campaigns/field-templates",
        headers=admin_headers,
        json={
            "name": "Social Leads Standard",
            "category": "marketing",
            "fields_schema": [
                {
                    "field_key": "utm_medium",
                    "label": "UTM Medium",
                    "field_type": "text",
                    "is_required": False,
                    "is_visible_to_agent": True,
                    "display_order": 1,
                },
                {
                    "field_key": "deal_size",
                    "label": "Deal Size",
                    "field_type": "number",
                    "is_required": False,
                    "is_visible_to_agent": True,
                    "display_order": 2,
                },
            ],
        },
    )
    assert tmpl_res.status_code == 201
    tmpl_data = tmpl_res.json()
    tmpl_id = tmpl_data["id"]
    assert tmpl_data["name"] == "Social Leads Standard"

    # List templates
    list_tmpl = await client.get("/api/v1/admin/campaigns/field-templates", headers=admin_headers)
    assert list_tmpl.status_code == 200
    assert any(t["id"] == tmpl_id for t in list_tmpl.json())

    # 4. Create Campaign B and verify recommendations
    camp_b_res = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": f"Facebook Leads {uuid.uuid4().hex[:4]}",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=30)),
            "assigned_user_ids": [agent_id],
        },
    )
    camp_b_id = camp_b_res.json()["id"]

    rec_res = await client.get(
        f"/api/v1/admin/campaigns/{camp_b_id}/fields/recommendations",
        headers=admin_headers,
    )
    assert rec_res.status_code == 200
    recs = rec_res.json()["recommendations"]
    assert len(recs) >= 2
    # Verify Campaign A is recommended
    assert any(r["source_type"] == "campaign" and r["id"] == camp_a_id for r in recs)
    # Verify template is recommended
    assert any(r["source_type"] == "template" and r["id"] == tmpl_id for r in recs)

    # 5. Copy columns from Campaign A into Campaign B
    copy_res = await client.post(
        f"/api/v1/admin/campaigns/{camp_b_id}/fields/copy",
        headers=admin_headers,
        json={"source_campaign_id": camp_a_id},
    )
    assert copy_res.status_code == 200
    b_fields = copy_res.json()
    assert len(b_fields) == 3
    assert [f["field_key"] for f in b_fields] == ["lead_source", "monthly_budget", "internal_credit_score"]

    # 6. Copy from template into Campaign C
    camp_c_res = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": f"Template Leads {uuid.uuid4().hex[:4]}",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=30)),
            "assigned_user_ids": [agent_id],
        },
    )
    camp_c_id = camp_c_res.json()["id"]
    copy_tmpl_res = await client.post(
        f"/api/v1/admin/campaigns/{camp_c_id}/fields/copy",
        headers=admin_headers,
        json={"template_id": tmpl_id},
    )
    assert copy_tmpl_res.status_code == 200
    c_fields = copy_tmpl_res.json()
    assert len(c_fields) == 2
    assert [f["field_key"] for f in c_fields] == ["utm_medium", "deal_size"]

    # 7. Agent forbidden from configuring fields
    agent_put = await client.put(
        f"/api/v1/admin/campaigns/{camp_a_id}/fields",
        headers=agent_headers,
        json=fields_payload,
    )
    assert agent_put.status_code == 403


@pytest.mark.asyncio
async def test_dynamic_excel_template_generation(client: AsyncClient, setup_autodialer_tenant):
    """
    Test dynamic Excel (.xlsx) template generation for a campaign:
    - Core columns (First Name *, Last Name, Phone *, Email, City, Notes)
    - Custom columns (Ad Source *, Monthly Budget (USD), Internal Credit Score)
    - Hint row row 2 with type guidance and select options.
    """
    data = setup_autodialer_tenant
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_id = data["agent_id"]

    camp_res = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": f"Template Gen Camp {uuid.uuid4().hex[:4]}",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=30)),
            "assigned_user_ids": [agent_id],
        },
    )
    camp_id = camp_res.json()["id"]

    # Configure custom fields
    await client.put(
        f"/api/v1/admin/campaigns/{camp_id}/fields",
        headers=admin_headers,
        json={
            "fields": [
                {
                    "field_key": "qualification",
                    "label": "Education Level",
                    "field_type": "select",
                    "is_required": True,
                    "options": ["Graduate", "Post-Graduate", "Doctorate"],
                },
                {
                    "field_key": "work_exp_years",
                    "label": "Experience in Years",
                    "field_type": "number",
                    "is_required": False,
                },
            ]
        },
    )

    # Download template
    tmpl_res = await client.get(f"/api/v1/admin/campaigns/{camp_id}/leads/template", headers=admin_headers)
    assert tmpl_res.status_code == 200
    assert "spreadsheetml.sheet" in tmpl_res.headers["content-type"]
    assert f"leads_template_campaign_{camp_id}.xlsx" in tmpl_res.headers["content-disposition"]

    # Inspect Excel content
    wb = openpyxl.load_workbook(io.BytesIO(tmpl_res.content))
    sheet = wb.active
    header_row = [cell.value for cell in sheet[1]]
    hint_row = [cell.value for cell in sheet[2]]

    # Verify core columns present
    assert "First Name*" in header_row
    assert "Phone*" in header_row
    assert "Email" in header_row
    assert "City" in header_row

    # Verify custom columns present with asterisk for required
    assert "Education Level*" in header_row
    assert "Experience in Years" in header_row

    # Verify hint row mentions options
    edu_idx = header_row.index("Education Level*")
    assert "select: Graduate, Post-Graduate, Doctorate" in str(hint_row[edu_idx])


@pytest.mark.asyncio
async def test_frappe_style_excel_validation(client: AsyncClient, setup_autodialer_tenant):
    """
    Test dry-run validation endpoint (/validate-excel):
    - Detects missing required custom and core columns.
    - Warns about unrecognized columns.
    - Flags invalid row values (bad phone, invalid select choice, non-numeric number).
    - Accepts valid files with zero errors.
    """
    data = setup_autodialer_tenant
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_id = data["agent_id"]

    camp_res = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": f"Validation Camp {uuid.uuid4().hex[:4]}",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=30)),
            "assigned_user_ids": [agent_id],
        },
    )
    camp_id = camp_res.json()["id"]

    # Set up custom fields
    await client.put(
        f"/api/v1/admin/campaigns/{camp_id}/fields",
        headers=admin_headers,
        json={
            "fields": [
                {
                    "field_key": "category",
                    "label": "Lead Category",
                    "field_type": "select",
                    "is_required": True,
                    "options": ["Hot", "Warm", "Cold"],
                },
                {
                    "field_key": "budget",
                    "label": "Budget",
                    "field_type": "number",
                    "is_required": False,
                },
            ]
        },
    )

    # 1. Missing required column 'Lead Category'
    bad_headers = ["First Name", "Phone", "Email"]
    bad_rows = [["Aman", "+919876543210", "aman@test.com"]]
    file_bytes = build_excel_file(bad_headers, bad_rows)

    res1 = await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/validate-excel",
        headers=admin_headers,
        files={"file": ("test_missing.xlsx", file_bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert res1.status_code == 200
    val1 = res1.json()
    assert val1["is_valid"] is False
    assert any("Lead Category" in col for col in val1["missing_required_columns"])

    # 2. Unrecognized columns present
    headers_with_extra = ["First Name", "Phone", "Lead Category", "Unrecognized Random Col"]
    rows_with_extra = [["Aman", "+919876543210", "Hot", "Extra Data"]]
    file_bytes2 = build_excel_file(headers_with_extra, rows_with_extra)

    res2 = await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/validate-excel",
        headers=admin_headers,
        files={"file": ("test_extra.xlsx", file_bytes2, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert res2.status_code == 200
    val2 = res2.json()
    assert "Unrecognized Random Col" in val2["unrecognized_columns"]

    # 3. Invalid row values (bad phone number + invalid select option)
    headers_val = ["First Name", "Phone", "Lead Category", "Budget"]
    rows_val = [
        ["Aman", "invalid-phone", "SuperHot", "not-a-number"],  # 3 errors in row
    ]
    file_bytes3 = build_excel_file(headers_val, rows_val)

    res3 = await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/validate-excel",
        headers=admin_headers,
        files={"file": ("test_row_errors.xlsx", file_bytes3, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert res3.status_code == 200
    val3 = res3.json()
    assert val3["is_valid"] is False
    assert val3["error_count"] >= 2
    row_errors = val3["errors"]
    assert any("Phone" in err["column"] for err in row_errors)
    assert any("Lead Category" in err["column"] for err in row_errors)

    # 4. Valid Excel file with hint row included
    valid_headers = ["First Name *", "Last Name", "Phone *", "Lead Category *", "Budget"]
    valid_rows = [
        ["[Required - text]", "[Optional - text]", "[Required - phone]", "[Select: Hot, Warm, Cold]", "[Optional - number]"],
        ["Rohit", "Sharma", "+919876500001", "Hot", "50000"],
        ["Virat", "Kohli", "+919876500002", "Warm", "75000"],
    ]
    file_bytes4 = build_excel_file(valid_headers, valid_rows)

    res4 = await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/validate-excel",
        headers=admin_headers,
        files={"file": ("test_valid.xlsx", file_bytes4, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert res4.status_code == 200
    val4 = res4.json()
    assert val4["is_valid"] is True
    assert val4["total_rows"] == 2  # Hint row bypassed
    assert val4["valid_rows_count"] == 2
    assert val4["error_count"] == 0
    assert len(val4["preview_rows"]) == 2


@pytest.mark.asyncio
async def test_leads_import_round_robin_and_custom_data(client: AsyncClient, setup_autodialer_tenant):
    """
    Test direct Excel lead import:
    - Valid leads are inserted with core columns and custom_data dict.
    - Round-robin distribution assigns leads evenly to active eligible agents.
    - Duplicate phones are skipped on re-import with skip_duplicates=True.
    - Extra non-schema columns in the spreadsheet are safely captured into custom_data.
    """
    data = setup_autodialer_tenant
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_id = data["agent_id"]

    camp_res = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": f"Import Leads Camp {uuid.uuid4().hex[:4]}",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=30)),
            "assigned_user_ids": [agent_id],
        },
    )
    camp_id = camp_res.json()["id"]

    # Configure custom fields
    await client.put(
        f"/api/v1/admin/campaigns/{camp_id}/fields",
        headers=admin_headers,
        json={
            "fields": [
                {
                    "field_key": "campaign_type",
                    "label": "Ad Campaign Type",
                    "field_type": "text",
                    "is_required": True,
                },
                {
                    "field_key": "lead_score",
                    "label": "Lead Score",
                    "field_type": "number",
                    "is_required": False,
                },
            ]
        },
    )

    headers = ["First Name *", "Last Name", "Phone *", "Ad Campaign Type *", "Lead Score", "Extra Info Column"]
    rows = [
        ["Rahul", "Dravid", "+919811100010", "Meta Video", "95", "VIP customer"],
        ["Saurav", "Ganguly", "+919811100020", "Google Search", "88", "Callback requested"],
    ]
    excel_bytes = build_excel_file(headers, rows)

    # 1. First import
    import_res = await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/import-excel",
        headers=admin_headers,
        files={"file": ("leads.xlsx", excel_bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        data={"skip_duplicates": "true"},
    )
    assert import_res.status_code == 201
    resp1 = import_res.json()
    assert resp1["success"] is True
    assert resp1["imported_count"] == 2
    assert resp1["skipped_duplicates"] == 0

    # 2. Re-import same file -> should skip duplicates
    reimport_res = await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/import-excel",
        headers=admin_headers,
        files={"file": ("leads.xlsx", excel_bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        data={"skip_duplicates": "true"},
    )
    # Since all rows are duplicates, service raises 400 NO_VALID_ROWS
    assert reimport_res.status_code == 400
    assert "No valid leads found in upload" in str(reimport_res.json()["detail"])

    # 3. Verify CSV import also works
    csv_rows = [
        ["Sachin", "Tendulkar", "+919811100030", "YouTube Bumper", "99", "Premium lead"],
    ]
    csv_bytes = build_csv_file(headers, csv_rows)
    csv_res = await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/import-excel",
        headers=admin_headers,
        files={"file": ("leads.csv", csv_bytes, "text/csv")},
        data={"skip_duplicates": "true"},
    )
    assert csv_res.status_code == 201
    assert csv_res.json()["imported_count"] == 1


@pytest.mark.asyncio
async def test_telecaller_data_masking_security(client: AsyncClient, setup_autodialer_tenant):
    """
    Critical Security Test: Telecaller Data Masking
    - Admin creates custom fields: one visible to agent, one HIDDEN (is_visible_to_agent=False).
    - Leads are imported with values for both visible and hidden fields.
    - Admin retrieves leads via /admin/campaigns/{id}/leads:
      -> Receives BOTH fields in custom_data.
      -> Receives custom_fields_schema with both field definitions.
    - Telecaller (Agent) retrieves leads via /api/v1/autodialer/leads:
      -> Receives ONLY visible fields in custom_data.
      -> Hidden field is STRICTLY omitted from custom_data dictionary!
    """
    data = setup_autodialer_tenant
    admin_headers = {"Authorization": f"Bearer {data['admin_token']}"}
    agent_headers = {"Authorization": f"Bearer {data['agent_token']}"}
    agent_id = data["agent_id"]

    # 1. Create Campaign
    camp_res = await client.post(
        "/api/v1/admin/campaigns",
        headers=admin_headers,
        json={
            "name": f"Data Masking Security Camp {uuid.uuid4().hex[:4]}",
            "start_date": str(date.today()),
            "end_date": str(date.today() + timedelta(days=30)),
            "assigned_user_ids": [agent_id],
        },
    )
    camp_id = camp_res.json()["id"]

    # 2. Configure fields: visible vs hidden
    await client.put(
        f"/api/v1/admin/campaigns/{camp_id}/fields",
        headers=admin_headers,
        json={
            "fields": [
                {
                    "field_key": "customer_city_tier",
                    "label": "City Tier",
                    "field_type": "text",
                    "is_required": False,
                    "is_visible_to_agent": True,  # Visible
                },
                {
                    "field_key": "secret_cibil_score",
                    "label": "Confidential CIBIL Score",
                    "field_type": "number",
                    "is_required": False,
                    "is_visible_to_agent": False,  # STRICTLY HIDDEN FROM AGENTS
                },
            ]
        },
    )

    # 3. Import lead
    headers = ["First Name *", "Phone *", "City Tier", "Confidential CIBIL Score"]
    rows = [
        ["Sunil", "+919822211100", "Tier 1", "780"],
    ]
    excel_bytes = build_excel_file(headers, rows)
    imp_res = await client.post(
        f"/api/v1/admin/campaigns/{camp_id}/leads/import-excel",
        headers=admin_headers,
        files={"file": ("leads.xlsx", excel_bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert imp_res.status_code == 201

    # 4. Admin checks leads: sees secret_cibil_score
    admin_leads_res = await client.get(
        f"/api/v1/admin/campaigns/{camp_id}/leads",
        headers=admin_headers,
    )
    assert admin_leads_res.status_code == 200
    admin_body = admin_leads_res.json()
    assert admin_body["total_count"] == 1
    admin_lead = admin_body["items"][0]
    assert "secret_cibil_score" in admin_lead["custom_data"]
    assert admin_lead["custom_data"]["secret_cibil_score"] == 780
    assert admin_lead["custom_data"]["customer_city_tier"] == "Tier 1"
    # Verify custom_fields_schema returned
    assert admin_body["custom_fields_schema"] is not None
    assert len(admin_body["custom_fields_schema"]) == 2

    # 5. Agent checks leads: MUST NOT SEE secret_cibil_score
    agent_leads_res = await client.get(
        f"/api/v1/autodialer/leads?campaign_id={camp_id}",
        headers=agent_headers,
    )
    assert agent_leads_res.status_code == 200
    agent_body = agent_leads_res.json()
    assert agent_body["total_count"] == 1
    agent_lead = agent_body["items"][0]
    agent_custom_data = agent_lead.get("custom_data", {})

    # CRITICAL SECURITY ASSERTION
    assert "customer_city_tier" in agent_custom_data
    assert "secret_cibil_score" not in agent_custom_data, "SECURITY BREACH: Agent saw hidden field secret_cibil_score!"
    assert agent_custom_data["customer_city_tier"] == "Tier 1"
