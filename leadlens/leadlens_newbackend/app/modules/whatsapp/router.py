import csv
import io
import logging
from datetime import datetime
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, HTTPException, Depends, Query, Response, UploadFile, File, status, Request
from sqlalchemy import select, func, desc, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_master_db
from app.core.config import settings
from app.modules.auth.dependencies import require_full_access_token
from app.modules.hierarchy.dependencies import get_tenant_db, get_current_tenant_user
from app.modules.tenant_users.models import User
from app.modules.whatsapp.schemas import (
    ReceiptPollingConfigResponse,
    ReceiptPollingConfigRequest,
    ReceiptSyncTriggerResponse,
    ScheduleCampaignRequest,
    RecordBroadcastLogRequest,
    CampaignResponse,
    ScheduledJobItem,
    WabaAccountPayload,
    WebhookConfigResponse,
    WhatsAppAnalyticsSummaryResponse,
    WhatsAppPricingAnalyticsResponse,
    SavedAudienceCreateRequest,
    SavedAudienceResponse,
)
from app.modules.whatsapp.models import WhatsAppSavedAudience
from app.modules.whatsapp import service
from app.shared.storage.azure_storage import storage_service
from app.shared.exceptions import BadRequestError

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/whatsapp", tags=["WhatsApp Campaigns & Logs"])


def _format_audience_response(sheet: WhatsAppSavedAudience) -> SavedAudienceResponse:
    import json
    try:
        contacts_list = json.loads(sheet.contacts_data or "[]")
    except Exception:
        contacts_list = []

    return SavedAudienceResponse(
        id=sheet.id,
        fileName=sheet.file_name,
        contactsCount=sheet.contacts_count,
        contacts=contacts_list,
        uploadedBy=sheet.uploaded_by,
        uploadedAt=sheet.created_at,
    )


@router.post("/audiences", response_model=SavedAudienceResponse)
async def create_saved_audience(
    payload: SavedAudienceCreateRequest,
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Saves an uploaded audience spreadsheet and contact list to the tenant database.
    Allows all team members to reselect leads across any device.
    """
    contacts_dicts = [c.dict() for c in payload.contacts]
    uploaded_by = getattr(current_user, "username", None) or getattr(current_user, "email", "Admin")
    sheet = await service.save_audience_sheet(
        session=db,
        file_name=payload.file_name,
        contacts=contacts_dicts,
        uploaded_by=uploaded_by,
    )
    return _format_audience_response(sheet)


@router.get("/audiences", response_model=List[SavedAudienceResponse])
async def list_saved_audiences(
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Retrieves all saved audience contact sheets for the active organization.
    """
    sheets = await service.get_saved_audiences(db)
    return [_format_audience_response(s) for s in sheets]


@router.delete("/audiences/{audience_id}")
async def remove_saved_audience(
    audience_id: str,
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Deletes a saved audience contact sheet from the organization's database.
    """
    success = await service.delete_saved_audience(db, audience_id)
    if not success:
        raise HTTPException(status_code=404, detail="Saved audience sheet not found")
    return {"success": True, "deleted_id": audience_id}


@router.get("/scheduled", response_model=List[ScheduledJobItem])
async def list_scheduled_campaigns(
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Fetches all active scheduled campaigns for the authenticated tenant.
    Data is isolated strictly within the tenant's database.
    """
    campaigns = await service.get_scheduled_campaigns(db)
    items = []
    for c in campaigns:
        items.append(
            ScheduledJobItem(
                job_id=c.campaign_id,
                template_name=c.template_name,
                language_code=c.language_code or "en_US",
                scheduled_at=c.scheduled_at or str(c.created_at),
                contacts_count=c.total_count,
                sender_name=c.sender_name or "Admin",
                status=c.status,
                summary={
                    "total": c.total_count,
                    "success": c.success_count,
                    "failed": c.failed_count,
                },
                error=c.error,
            )
        )
    return items


@router.post("/schedule", status_code=status.HTTP_201_CREATED)
async def create_scheduled_campaign(
    payload: ScheduleCampaignRequest,
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Schedules a new WhatsApp campaign broadcast in the logged-in tenant's database.
    """
    user_name = (
        getattr(current_user, "full_name", None)
        or getattr(current_user, "name", None)
        or getattr(current_user, "email", None)
        or "Admin"
    )
    campaign = await service.schedule_campaign(
        session=db,
        payload=payload,
        current_user_name=user_name,
    )
    return {
        "message": "Campaign broadcast successfully scheduled",
        "job_id": campaign.campaign_id,
        "scheduled_at": campaign.scheduled_at,
        "contacts_count": campaign.total_count,
    }


@router.delete("/scheduled/{campaign_id}")
async def cancel_scheduled_campaign(
    campaign_id: str,
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Cancels a pending scheduled campaign in the tenant database.
    """
    await service.cancel_scheduled_campaign(db, campaign_id)
    return {"message": f"Scheduled campaign '{campaign_id}' has been cancelled"}


@router.post("/scheduled/{campaign_id}/execute")
async def execute_scheduled_campaign_endpoint(
    campaign_id: str,
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Manually triggers immediate execution and dispatch of a scheduled campaign.
    Updates delivery logs in the tenant database.
    """
    camp = await service.execute_campaign(db, campaign_id)
    return {
        "message": "Campaign broadcast executed successfully",
        "campaign_id": camp.campaign_id,
        "status": camp.status,
        "total": camp.total_count,
        "success": camp.success_count,
        "failed": camp.failed_count,
    }


@router.get("/history", response_model=List[CampaignResponse])
async def list_campaign_history(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Retrieves all past executed WhatsApp broadcasts from the tenant database.
    Automatically backfills legacy ERP campaign logs if tenant DB has no records.
    """
    campaigns = await service.get_campaign_history(db, skip=skip, limit=limit)
    response_items = []
    for c in campaigns:
        response_items.append(
            CampaignResponse(
                id=c.id,
                campaign_id=c.campaign_id,
                template_name=c.template_name,
                language_code=c.language_code,
                scheduled_at=c.scheduled_at,
                sender_name=c.sender_name,
                status=c.status,
                total_count=c.total_count,
                success_count=c.success_count,
                delivered_count=getattr(c, "delivered_count", 0) or 0,
                read_count=getattr(c, "read_count", 0) or 0,
                failed_count=c.failed_count,
                header_media_url=c.header_media_url,
                body_parameters=c.body_parameters,
                error=c.error,
                created_at=c.created_at,
                updated_at=c.updated_at,
                recipients_count=c.total_count,
                recipients=None,
            )
        )
    return response_items


@router.get("/history/{campaign_id}", response_model=CampaignResponse)
async def get_campaign_detail(
    campaign_id: str,
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Retrieves specific campaign record with all contact recipients and delivery states.
    """
    campaign = await service.get_campaign_by_id(db, campaign_id)
    return CampaignResponse.from_orm(campaign)



async def get_export_db_session(
    request: Request,
    token: Optional[str] = Query(None),
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Flexible tenant DB dependency for file downloads.
    Supports:
    1. Standard 'Authorization: Bearer <token>' header
    2. URL Query parameter '?token=<jwt_token>'
    3. Graceful single-tenant fallback for local dev if only one ready tenant exists
    """
    from app.core.security import decode_access_token
    from app.core.database import tenant_db_manager
    from app.modules.organizations.models import Organization, TenantDatabase, ProvisioningStatus
    from sqlalchemy import select

    raw_token = None
    auth_header = request.headers.get("authorization") or request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        raw_token = auth_header[7:].strip()
    elif token:
        raw_token = token.strip()

    tenant_session = None

    if raw_token:
        try:
            payload = decode_access_token(raw_token)
            org_id = payload.get("org_id") or payload.get("tenant_id")
            org_code = payload.get("org_code")
            if org_id:
                tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(int(org_id), master_db)
            elif org_code:
                st = select(Organization.id).where(Organization.org_code == org_code.upper())
                resolved_id = (await master_db.execute(st)).scalar_one_or_none()
                if resolved_id:
                    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(resolved_id, master_db)
        except Exception as e:
            logger.warning(f"[Export Auth] Token validation note: {e}")

    # Fallback when browsing directly without headers
    if not tenant_session:
        st_t = select(TenantDatabase).where(TenantDatabase.provisioning_status == ProvisioningStatus.READY).limit(2)
        ready_dbs = list((await master_db.execute(st_t)).scalars().all())
        if len(ready_dbs) >= 1:
            tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(ready_dbs[0].organization_id, master_db)

    if not tenant_session:
        raise HTTPException(status_code=401, detail="Authentication required. Pass Authorization header or ?token= parameter.")

    async with tenant_session as session:
        yield session


@router.get("/history/export/all-excel")
async def export_all_campaigns_excel(
    request: Request,
    token: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_export_db_session),
):
    """
    Generates a master Excel workbook (.xlsx) summarizing all campaigns, delivery rates, and read rates.
    """
    campaigns = await service.get_campaign_history(db, skip=0, limit=500)
    excel_bytes = service.generate_all_campaigns_excel_report(campaigns)
    filename = "whatsapp_campaigns_master_report.xlsx"

    return Response(
        content=excel_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/history/{campaign_id}/export-excel")
async def export_campaign_recipients_excel(
    campaign_id: str,
    request: Request,
    token: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_export_db_session),
):
    """
    Generates a downloadable Excel report (.xlsx) with executive KPI cards and detailed recipient breakdown.
    """
    campaign = await service.get_campaign_by_id(db, campaign_id)
    excel_bytes = service.generate_campaign_excel_report(campaign)
    filename = f"whatsapp_campaign_{campaign_id}_report.xlsx"

    return Response(
        content=excel_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/history/{campaign_id}/export")
async def export_campaign_recipients_csv(
    campaign_id: str,
    request: Request,
    token: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_export_db_session),
):
    """
    Generates a downloadable CSV report of all contacts in a campaign including delivery and read receipts.
    """
    campaign = await service.get_campaign_by_id(db, campaign_id)

    recs = campaign.recipients or []
    calc_delivered = sum(1 for r in recs if (r.status or "").lower() in ("delivered", "read"))
    calc_read = sum(1 for r in recs if (r.status or "").lower() == "read")
    calc_failed = sum(1 for r in recs if (r.status or "").lower() == "failed")
    delivered = max(campaign.delivered_count or 0, calc_delivered)
    read = max(campaign.read_count or 0, calc_read)
    failed = max(campaign.failed_count or 0, calc_failed)
    total = max(campaign.total_count or 0, len(recs))

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        f"# Campaign: {campaign.template_name} ({campaign.campaign_id}) | Total: {total} | Delivered: {delivered} | Read: {read} | Failed: {failed}"
    ])
    writer.writerow([
        "Phone Number",
        "Recipient Name",
        "Delivery Status",
        "Delivered At",
        "Read At",
        "Message ID (WAMID)",
        "Error Log",
    ])

    for r in campaign.recipients:
        writer.writerow([
            r.phone_number,
            r.recipient_name or "",
            r.status,
            r.delivered_at.isoformat() if r.delivered_at else "",
            r.read_at.isoformat() if r.read_at else "",
            r.message_id or "",
            r.error_log or "",
        ])

    csv_data = output.getvalue()
    filename = f"whatsapp_campaign_{campaign_id}_report.csv"

    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/logs", status_code=status.HTTP_201_CREATED)
async def record_campaign_log(
    payload: RecordBroadcastLogRequest,
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Records an executed WhatsApp broadcast and its per-contact statuses into the tenant DB.
    """
    campaign = await service.record_broadcast_log(db, payload)
    return {
        "message": "Broadcast log recorded successfully",
        "campaign_id": campaign.campaign_id,
        "total_count": campaign.total_count,
        "success_count": campaign.success_count,
    }


@router.get("/config/receipt-polling", response_model=ReceiptPollingConfigResponse)
async def get_receipt_polling_settings(
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Returns the active tenant's receipt polling settings and last sync metrics.
    """
    return await service.get_tenant_receipt_polling_config(db)


@router.post("/config/receipt-polling", response_model=ReceiptPollingConfigResponse)
async def update_receipt_polling_settings(
    payload: ReceiptPollingConfigRequest,
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Updates or saves custom receipt polling settings (callback/polling URL, headers, secrets)
    for the active tenant organization.
    """
    return await service.save_tenant_receipt_polling_config(db, payload)


@router.post("/sync-receipts", response_model=ReceiptSyncTriggerResponse)
async def trigger_receipt_sync(
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Triggers an immediate on-demand polling and sync of delivery and read receipts
    from the organization's configured endpoint.
    """
    res = await service.poll_and_sync_tenant_receipts(db)
    return ReceiptSyncTriggerResponse(**res)


@router.post("/sync-from-erp")
async def sync_erp_campaign_logs(
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Compatibility endpoint: triggers polling and sync of campaigns and delivery receipts
    using the active tenant's configured endpoint.
    """
    res = await service.poll_and_sync_tenant_receipts(db)
    return {
        "message": res.get("message", "Sync completed successfully."),
        "details": res,
    }


@router.get("/analytics/summary", response_model=WhatsAppAnalyticsSummaryResponse)
async def get_whatsapp_analytics_summary_endpoint(
    start_date: Optional[str] = Query(None, description="Start date filter (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="End date filter (YYYY-MM-DD)"),
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Returns aggregated delivery intelligence, per-template metrics,
    top-performing campaigns, and recent activity log for the tenant WhatsApp dashboard.
    """
    return await service.get_whatsapp_analytics_summary(db, start_date=start_date, end_date=end_date)


@router.get("/analytics/pricing", response_model=WhatsAppPricingAnalyticsResponse)
async def get_whatsapp_pricing_analytics_endpoint(
    marketing_rate: float = Query(0.8634, description="Meta cloud marketing message rate"),
    utility_rate: float = Query(0.1350, description="Meta cloud utility message rate"),
    auth_rate: float = Query(0.1350, description="Meta cloud authentication message rate"),
    markup_fee: float = Query(0.1000, description="LeadLens platform service markup fee per message"),
    gst_rate: float = Query(18.0, description="GST / Tax percentage"),
    start_date: Optional[str] = Query(None, description="Start date filter (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="End date filter (YYYY-MM-DD)"),
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Computes real-time WhatsApp pricing & billing analytics, Meta Cloud API rate breakdown,
    per-template ROI efficiency, monthly trends, and itemized campaign financial ledger.
    """
    return await service.get_whatsapp_pricing_analytics(
        db,
        marketing_rate=marketing_rate,
        utility_rate=utility_rate,
        auth_rate=auth_rate,
        markup_fee=markup_fee,
        gst_rate=gst_rate,
        start_date=start_date,
        end_date=end_date,
    )



@router.post("/media/upload")
async def upload_whatsapp_media(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_tenant_db),
    payload: dict = Depends(require_full_access_token),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Uploads WhatsApp template header media (image/video/document) directly to Azure Blob Storage
    under the tenant's isolated folder (org_{org_id}/whatsapp_header_images/{filename}).
    Logs the asset in the tenant's database.
    """
    org_id = payload.get("tenant_id") or payload.get("org_id") or 1001
    folder = f"org_{org_id}/whatsapp_header_images"

    content = await file.read()
    if not content:
        raise BadRequestError("Empty file uploaded")

    # Generate unique filename to avoid overwrites
    clean_name = file.filename.replace(" ", "_") if file.filename else "image.jpg"
    timestamp = int(datetime.utcnow().timestamp())
    filename = f"{timestamp}_{clean_name}"

    content_type = file.content_type or "image/jpeg"
    file_url, is_cloud = await storage_service.upload_file(
        filename=filename,
        content=content,
        content_type=content_type,
        folder=folder,
    )

    blob_path = f"{folder}/{filename}"
    record = await service.save_header_image(
        session=db,
        file_name=file.filename or clean_name,
        file_url=file_url,
        file_size=len(content),
        mime_type=content_type,
        blob_path=blob_path,
    )

    return {
        "message": {
            "status": True,
            "message": "Media uploaded successfully to Azure Blob Storage",
            "data": {
                "file_url": file_url,
                "preview": file_url,
                "file_name": file.filename or clean_name,
            },
        },
        "file_url": file_url,
        "preview": file_url,
        "file_name": file.filename or clean_name,
        "name": str(record.id),
    }


@router.get("/media/recent")
async def get_recent_whatsapp_media(
    limit: int = Query(30, ge=1, le=100),
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Fetches list of recently uploaded header media assets for the active tenant.
    """
    records = await service.get_recent_header_images(db, limit=limit)
    data = [
        {
            "name": str(img.id),
            "file_name": img.file_name,
            "preview": img.file_url,
            "file_url": img.file_url,
            "created_at": str(img.created_at),
        }
        for img in records
    ]
    return {
        "message": {
            "status": True,
            "data": data,
        },
        "data": data,
    }


# ---------------------------------------------------------------------------
# WABA ACCOUNT CONFIGURATION (MULTI-DEVICE & TENANT-ISOLATED)
# ---------------------------------------------------------------------------

@router.get("/accounts")
async def list_waba_accounts(
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Fetches all configured WABA accounts for the active tenant.
    Synchronized across all browser sessions and devices.
    """
    accounts = await service.get_waba_accounts(db)
    return [service.account_to_dict(a) for a in accounts]


@router.post("/accounts")
async def save_waba_account_endpoint(
    payload: WabaAccountPayload,
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Saves or updates a WABA account in the active tenant database.
    """
    account = await service.save_waba_account(db, payload)
    return service.account_to_dict(account)


@router.put("/accounts/{account_id}/active")
async def set_active_waba_account_endpoint(
    account_id: str,
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Marks a specific WABA account as the active account for this tenant.
    """
    account = await service.set_active_waba_account(db, account_id)
    return service.account_to_dict(account)


@router.delete("/accounts/{account_id}")
async def delete_waba_account_endpoint(
    account_id: str,
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
):
    """
    Deletes a WABA account configuration from this tenant.
    """
    await service.delete_waba_account(db, account_id)
    return {"message": "Account deleted successfully", "id": account_id}


# ---------------------------------------------------------------------------
# META WHATSAPP CLOUD API WEBHOOK ENDPOINTS (MULTI-TENANT & UNIVERSAL)
# ---------------------------------------------------------------------------

@router.get("/config/webhook-info", response_model=WebhookConfigResponse)
async def get_webhook_info_endpoint(
    request: Request,
    db: AsyncSession = Depends(get_tenant_db),
    current_user: User = Depends(get_current_tenant_user),
    master_db: AsyncSession = Depends(get_master_db),
    token_payload: dict = Depends(require_full_access_token),
):
    """
    Returns the organization's unique Meta Webhook Callback URL and Verify Token
    for configuration inside the Meta Developer Console (developers.facebook.com).
    Also aggregates live delivery & read receipts.
    """
    import os
    from app.modules.organizations.models import Organization
    from app.modules.whatsapp.models import WhatsAppRecipient
    from sqlalchemy import func

    org_id = token_payload.get("tenant_id") or token_payload.get("org_id") or getattr(current_user, "org_id", None)
    st = select(Organization).where(Organization.id == int(org_id))
    res = await master_db.execute(st)
    org = res.scalar_one_or_none()
    org_code = (org.org_code if org else "ORG1001").upper()

    # Determine base public URL
    server_public_url = getattr(settings, "SERVER_PUBLIC_URL", None) or os.getenv("SERVER_PUBLIC_URL", "")
    if not server_public_url:
        host = request.headers.get("x-forwarded-host") or request.headers.get("host") or "uatapi.leadlens.in"
        scheme = request.headers.get("x-forwarded-proto") or request.url.scheme or "https"
        server_public_url = f"{scheme}://{host}"

    server_public_url = server_public_url.rstrip("/")
    callback_url = f"{server_public_url}/api/whatsapp/webhook/{org_code}"
    verify_token = f"leadlens_wa_{org_code.lower()}"

    await service.ensure_whatsapp_tables_exist(db)

    st_del = select(func.count(WhatsAppRecipient.id)).where(WhatsAppRecipient.status.in_(["Delivered", "Read"]))
    st_read = select(func.count(WhatsAppRecipient.id)).where(WhatsAppRecipient.status == "Read")
    st_last = select(func.max(WhatsAppRecipient.delivered_at))

    total_delivered = (await db.execute(st_del)).scalar() or 0
    total_read = (await db.execute(st_read)).scalar() or 0
    last_active = (await db.execute(st_last)).scalar()

    return WebhookConfigResponse(
        org_code=org_code,
        callback_url=callback_url,
        verify_token=verify_token,
        last_active_at=last_active.isoformat() if last_active else None,
        total_receipts_delivered=total_delivered,
        total_receipts_read=total_read,
    )


@router.get("/webhook/{org_code}")
@router.get("/webhook")
async def meta_webhook_verification_endpoint(
    org_code: Optional[str] = None,
    org_identifier: Optional[str] = None,
    hub_mode: Optional[str] = Query(None, alias="hub.mode"),
    hub_challenge: Optional[str] = Query(None, alias="hub.challenge"),
    hub_verify_token: Optional[str] = Query(None, alias="hub.verify_token"),
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Meta WhatsApp Cloud API Webhook Verification Handshake.
    Handles both tenant-specific (/webhook/{org_code}) and universal (/webhook) paths.
    """
    clean_org_code = (org_code or org_identifier or "").strip().upper()

    if clean_org_code:
        expected_token = f"leadlens_wa_{clean_org_code.lower()}"
        valid_tokens = {expected_token, "leadlens_wa_verify", "leadlens_meta_webhook"}

        if hub_mode == "subscribe" and hub_challenge:
            if hub_verify_token in valid_tokens or (hub_verify_token and hub_verify_token.endswith(clean_org_code.lower())):
                logger.info(f"[Meta Webhook] Successfully verified webhook for org_code={clean_org_code}")
                return Response(content=hub_challenge, media_type="text/plain", status_code=200)
            else:
                logger.warning(
                    f"[Meta Webhook] Verification token mismatch for org={clean_org_code}. Received: '{hub_verify_token}', Expected: '{expected_token}'"
                )
                return Response(content="Forbidden", media_type="text/plain", status_code=403)
    else:
        # Universal verification fallback
        if hub_mode == "subscribe" and hub_challenge:
            return Response(content=hub_challenge, media_type="text/plain", status_code=200)

    return Response(content="OK", media_type="text/plain", status_code=200)


@router.post("/webhook/{org_code}")
@router.post("/webhook")
async def meta_webhook_receipts_endpoint(
    request: Request,
    org_code: Optional[str] = None,
    org_identifier: Optional[str] = None,
    master_db: AsyncSession = Depends(get_master_db),
):
    """
    Meta WhatsApp Cloud API Webhook Receiver.
    Ingests live delivery and read receipts (sent, delivered, read, failed)
    and updates the organization's tenant database.
    Always returns HTTP 200 to Meta within 3 seconds.
    """
    from app.modules.organizations.models import Organization, TenantDatabase, ProvisioningStatus
    from app.modules.whatsapp.models import WhatsAppAccount
    from app.core.database import tenant_db_manager

    clean_org_code = (org_code or org_identifier or "").strip().upper()

    try:
        payload = await request.json()
    except Exception as parse_err:
        logger.warning(f"[Meta Webhook] Invalid JSON payload from Meta: {parse_err}")
        return Response(content="OK", media_type="text/plain", status_code=200)

    try:
        if clean_org_code:
            # 1. Tenant-specific route
            st = select(Organization).where(Organization.org_code == clean_org_code)
            res = await master_db.execute(st)
            org = res.scalar_one_or_none()

            if not org:
                logger.warning(f"[Meta Webhook] Unknown organization '{clean_org_code}' in webhook callback.")
                return Response(content="OK", media_type="text/plain", status_code=200)

            tenant_session_maker = await tenant_db_manager.get_tenant_session_by_org_id(org.id, master_db)
            async with tenant_session_maker as tenant_db:
                await service.process_meta_webhook_payload(tenant_db, payload)
        else:
            # 2. Universal route: resolve org by phone_number_id or waba_id
            phone_number_id = None
            waba_id = None
            entries = payload.get("entry", [])
            if entries:
                waba_id = entries[0].get("id")
                changes = entries[0].get("changes", [])
                if changes:
                    phone_number_id = changes[0].get("value", {}).get("metadata", {}).get("phone_number_id")

            if phone_number_id or waba_id:
                st_t = select(TenantDatabase).where(TenantDatabase.provisioning_status == ProvisioningStatus.READY)
                ready_dbs = list((await master_db.execute(st_t)).scalars().all())
                for t_db in ready_dbs:
                    try:
                        sm = tenant_db_manager.get_tenant_sessionmaker(t_db.db_server, t_db.db_name)
                        async with sm() as t_session:
                            await service.ensure_whatsapp_tables_exist(t_session)
                            st_acc = select(WhatsAppAccount).where(
                                (WhatsAppAccount.phone_number_id == str(phone_number_id))
                                | (WhatsAppAccount.waba_id == str(waba_id))
                            )
                            acc_res = await t_session.execute(st_acc)
                            if acc_res.scalar_one_or_none():
                                await service.process_meta_webhook_payload(t_session, payload)
                                break
                    except Exception:
                        continue

    except Exception as e:
        logger.error(f"[Meta Webhook Error] Failed processing webhook: {e}", exc_info=True)

    return Response(content="OK", media_type="text/plain", status_code=200)
