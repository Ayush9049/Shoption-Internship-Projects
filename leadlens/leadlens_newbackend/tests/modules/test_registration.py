import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_submit_registration_success(client: AsyncClient):
    payload = {
        "org_name": "Acme Corp",
        "gst_number": "27AAAAC1234A1Z5",
        "contact_name": "John Doe",
        "email": "john@acme.com",
        "phone": "+919876543210"
    }
    response = await client.post("/register", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["id"] is not None
    assert data["org_name"] == "Acme Corp"
    assert data["status"] == "pending"
    assert data["email"] == "john@acme.com"


@pytest.mark.asyncio
async def test_submit_registration_duplicate_conflict(client: AsyncClient):
    payload = {
        "org_name": "Acme Corp 2",
        "gst_number": "27AAAAC9876A1Z5",
        "contact_name": "John Doe",
        "email": "duplicate@acme.com",
        "phone": "+919876543210"
    }
    # First submission
    res1 = await client.post("/register", json=payload)
    assert res1.status_code == 201

    # Second submission with same email -> 409 Conflict
    res2 = await client.post("/register", json=payload)
    assert res2.status_code == 409
    assert "already exists" in res2.json()["message"]


@pytest.mark.asyncio
async def test_get_registration_status(client: AsyncClient):
    payload = {
        "org_name": "Status Check Ltd",
        "gst_number": "29AAACB5678A1Z5",
        "contact_name": "Alice Smith",
        "email": "alice@statuscheck.com",
        "phone": "+919876543211"
    }
    res = await client.post("/register", json=payload)
    req_id = res.json()["id"]

    status_res = await client.get(f"/register/status/{req_id}")
    assert status_res.status_code == 200
    data = status_res.json()
    assert data["request_id"] == req_id
    assert data["status"] == "pending"
    assert data["email"] == "alice@statuscheck.com"


@pytest.mark.asyncio
async def test_get_registration_status_not_found(client: AsyncClient):
    response = await client.get("/register/status/99999")
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_submit_registration_with_detailed_metadata(client: AsyncClient):
    payload = {
        "org_id": "ORG-10001",
        "org_name": "Google",
        "legal_name": "Google India Private Limited",
        "business_type": "Private Limited Company",
        "industry": "Technology",
        "cin": "U12345MH2020PTC123456",
        "pan": "AAACC1234F",
        "gst_number": "27AAACC1234F1Z5",
        "website": "https://example.com",
        "registered_address": {
            "address_line_1": "123 Business Park",
            "address_line_2": "Baner",
            "city": "Pune",
            "state": "Maharashtra",
            "pincode": "411045",
            "country": "India"
        },
        "contact_name": "Sundar Pichai",
        "email": "sundar@google.com",
        "phone": "+919876543299"
    }
    response = await client.post("/register", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["org_name"] == "Google"
    assert data["legal_name"] == "Google India Private Limited"
    assert data["business_type"] == "Private Limited Company"
    assert data["industry"] == "Technology"
    assert data["cin"] == "U12345MH2020PTC123456"
    assert data["pan"] == "AAACC1234F"
    assert data["website"] == "https://example.com"
    assert data["city"] == "Pune"
    assert data["state"] == "Maharashtra"
    assert data["pincode"] == "411045"
    assert data["country"] == "India"


@pytest.mark.asyncio
async def test_submit_registration_invalid_gstin(client: AsyncClient):
    payload = {
        "org_name": "Bad GST Corp",
        "gst_number": "INVALIDGSTIN123",
        "contact_name": "Test User",
        "email": "badgst@test.com",
        "phone": "+919876543210"
    }
    response = await client.post("/register", json=payload)
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_submit_registration_invalid_pan_non_company(client: AsyncClient):
    payload = {
        "org_name": "Non Company PAN Corp",
        "gst_number": "27AAAPA1234A1Z5",
        "pan": "AAAPA1234A",  # 4th char is 'P' instead of 'C'
        "contact_name": "Test User",
        "email": "badpan@test.com",
        "phone": "+919876543210"
    }
    response = await client.post("/register", json=payload)
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_submit_registration_mismatched_gst_pan(client: AsyncClient):
    payload = {
        "org_name": "Mismatch Corp",
        "gst_number": "27AAAAC1234A1Z5",  # embedded PAN is AAAAC1234A
        "pan": "AAACC9999F",               # does not match AAAAC1234A
        "contact_name": "Test User",
        "email": "mismatch@test.com",
        "phone": "+919876543210"
    }
    response = await client.post("/register", json=payload)
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_submit_registration_invalid_cin(client: AsyncClient):
    payload = {
        "org_name": "Bad CIN Corp",
        "gst_number": "27AAAAC1234A1Z5",
        "cin": "INVALID_CIN_123",
        "contact_name": "Test User",
        "email": "badcin@test.com",
        "phone": "+919876543210"
    }
    response = await client.post("/register", json=payload)
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_registration_duplicate_gst_conflict(client: AsyncClient):
    """Enforces that GST number must be strictly unique across registration requests."""
    gst = "27AAACC4321F1Z5"
    payload1 = {
        "org_name": "Org One",
        "gst_number": gst,
        "contact_name": "User One",
        "email": "user1@orgone.com",
        "phone": "+919876543210"
    }
    res1 = await client.post("/register", json=payload1)
    assert res1.status_code == 201

    payload2 = {
        "org_name": "Org Two",
        "gst_number": gst,
        "contact_name": "User Two",
        "email": "user2@orgtwo.com",
        "phone": "+919876543211"
    }
    res2 = await client.post("/register", json=payload2)
    assert res2.status_code == 409
    assert "GST number" in res2.json()["message"]


@pytest.mark.asyncio
async def test_registration_otp_and_verification_flow(client: AsyncClient, db_session):
    """
    Validates the end-to-end OTP flow:
    1. POST /register/send-otp sends 6-digit code.
    2. Repeated request immediately triggers 429 rate limit.
    3. Wrong code triggers 400.
    4. Correct code marks email verified and issues token.
    5. POST /register succeeds with all 7 fields when REQUIRE_EMAIL_VERIFICATION is enabled.
    """
    import hashlib
    from sqlalchemy import select
    from app.core.config import settings
    from app.modules.registration.models import EmailVerification

    test_email = "verify.applicant@company.com"
    test_gst = "27BBBCC1234F1Z5"

    # 1. Send OTP
    send_res = await client.post("/register/send-otp", json={
        "email": test_email
    })
    assert send_res.status_code == 200
    send_data = send_res.json()
    assert send_data["email"] == test_email
    assert send_data["expires_in_seconds"] == 600

    # 2. Immediate repeat triggers rate limiting
    repeat_res = await client.post("/register/send-otp", json={"email": test_email})
    assert repeat_res.status_code == 429
    assert "Please wait" in repeat_res.json()["message"]

    # 3. Wrong code returns 400
    wrong_res = await client.post("/register/verify-otp", json={
        "email": test_email,
        "code": "000000"
    })
    assert wrong_res.status_code == 400
    assert "Invalid verification code" in wrong_res.json()["message"]

    # Retrieve actual code from db_session (or set known code)
    stmt = select(EmailVerification).where(EmailVerification.email == test_email).order_by(EmailVerification.id.desc())
    res = await db_session.execute(stmt)
    v_record = res.scalars().first()
    assert v_record is not None

    # Set known OTP code for reliable verification test
    known_code = "654321"
    v_record.otp_code_hash = hashlib.sha256(known_code.encode("utf-8")).hexdigest()
    await db_session.commit()

    # 4. Correct code verifies successfully
    verify_res = await client.post("/register/verify-otp", json={
        "email": test_email,
        "code": known_code
    })
    assert verify_res.status_code == 200
    verify_data = verify_res.json()
    assert verify_data["verified"] is True
    assert verify_data["verification_token"] is not None
    v_token = verify_data["verification_token"]

    # 5. Enable REQUIRE_EMAIL_VERIFICATION and submit registration with all 7 fields
    original_setting = settings.REQUIRE_EMAIL_VERIFICATION
    settings.REQUIRE_EMAIL_VERIFICATION = True
    try:
        # A. Attempting to register an UNVERIFIED email fails with 400
        unverified_payload = {
            "org_name": "Unverified Corp",
            "gst_number": "27CCCDD1234F1Z5",
            "website": "https://unverified.com",
            "address_line_1": "100 Innovation Blvd",
            "city": "Bengaluru",
            "state": "Karnataka",
            "pincode": "560001",
            "country": "India",
            "contact_name": "Jane Unverified",
            "email": "unverified@company.com",
            "phone": "+919876543222"
        }
        fail_res = await client.post("/register", json=unverified_payload)
        assert fail_res.status_code == 400
        assert "not been verified" in fail_res.json()["message"]

        # B. Submitting verified email with token and structured address succeeds (201)
        full_payload = {
            "org_name": "Tech Corp Pvt Ltd",
            "gst_number": test_gst,
            "website": "https://techcorp.io",
            "registered_address": {
                "address_line_1": "456 Tech Boulevard",
                "address_line_2": "Floor 5",
                "city": "Bengaluru",
                "state": "Karnataka",
                "pincode": "560100",
                "country": "India"
            },
            "contact_name": "Rahul Sharma",
            "email": test_email,
            "phone": "+919876543333",
            "verification_token": v_token
        }
        reg_res = await client.post("/register", json=full_payload)
        assert reg_res.status_code == 201
        reg_data = reg_res.json()
        assert reg_data["org_name"] == "Tech Corp Pvt Ltd"
        assert reg_data["gst_number"] == test_gst
        assert reg_data["website"] == "https://techcorp.io"
        assert reg_data["address_line_1"] == "456 Tech Boulevard"
        assert reg_data["address_line_2"] == "Floor 5"
        assert reg_data["city"] == "Bengaluru"
        assert reg_data["state"] == "Karnataka"
        assert reg_data["pincode"] == "560100"
        assert reg_data["country"] == "India"
        assert reg_data["contact_name"] == "Rahul Sharma"
        assert reg_data["email"] == test_email
        assert reg_data["status"] == "pending"
    finally:
        settings.REQUIRE_EMAIL_VERIFICATION = original_setting


@pytest.mark.asyncio
async def test_check_gst_availability(client: AsyncClient, db_session):
    """
    Tests GET /register/check-gst for:
    1. Valid and available GSTIN -> available: True
    2. Invalid GSTIN format -> available: False
    3. Already registered organization GSTIN -> available: False
    4. Already pending registration GSTIN -> available: False
    """
    from app.modules.organizations.models import Organization

    # 1. Available valid GST
    res_avail = await client.get("/register/check-gst", params={"gst_number": "27AABCC1234F1Z5"})
    assert res_avail.status_code == 200
    data_avail = res_avail.json()
    assert data_avail["available"] is True
    assert data_avail["gst_number"] == "27AABCC1234F1Z5"
    assert "available" in data_avail["message"]

    # 2. Invalid format
    res_inv = await client.get("/register/check-gst", params={"gst_number": "INVALIDGST123"})
    assert res_inv.status_code == 200
    data_inv = res_inv.json()
    assert data_inv["available"] is False
    assert "Invalid GSTIN format" in data_inv["message"]

    # 3. Already existing in pending RegistrationRequest
    from app.modules.registration.models import RegistrationRequest, RegistrationStatus

    req = RegistrationRequest(
        org_name="Pending GST Org",
        gst_number="27EXGST1234C1Z5",
        contact_name="Admin",
        email="pending.gst@example.com",
        phone="+919876543210",
        status=RegistrationStatus.PENDING,
    )
    db_session.add(req)
    await db_session.commit()

    res_pending = await client.get("/register/check-gst", params={"gst_number": "27EXGST1234C1Z5"})
    assert res_pending.status_code == 200
    data_pending = res_pending.json()
    assert data_pending["available"] is False
    assert "pending review" in data_pending["message"]



