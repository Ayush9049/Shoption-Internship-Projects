import asyncio
import json
import logging
import os
import ssl
import urllib.request
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, delete, update
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.database import TenantBase
from app.modules.whatsapp.models import (
    WhatsAppAccount,
    WhatsAppCampaign,
    WhatsAppRecipient,
    WhatsAppSettings,
    WhatsAppHeaderImage,
    WhatsAppSavedAudience,
)
from app.modules.autodialer.models import OrgSetting
from app.modules.whatsapp.schemas import (
    ScheduleCampaignRequest,
    RecordBroadcastLogRequest,
    WabaAccountPayload,
    ReceiptPollingConfigRequest,
    ReceiptPollingConfigResponse,
    WhatsAppAnalyticsSummaryResponse,
    DeliveryMetrics,
    TemplateMetricItem,
    TopCampaignItem,
    RecentActivityItem,
    RateCardConfig,
    PricingSummary,
    CategoryPricingStat,
    TemplatePricingItem,
    MonthlyBillingTrend,
    CampaignBillingItem,
    WhatsAppPricingAnalyticsResponse,
)
from app.shared.exceptions import NotFoundError, BadRequestError

logger = logging.getLogger(__name__)

_ensured_dbs = set()
_backfill_locks: Dict[str, asyncio.Lock] = {}


def _get_tenant_backfill_lock(key: str) -> asyncio.Lock:
    if key not in _backfill_locks:
        _backfill_locks[key] = asyncio.Lock()
    return _backfill_locks[key]


async def ensure_whatsapp_tables_exist(session: AsyncSession) -> None:
    """
    Safely creates whatsapp_campaigns and whatsapp_recipients tables
    in the active tenant database if they do not yet exist, leaving all
    existing tables completely untouched. Runs once per tenant database session.
    Also ensures newly added status tracking columns and indexes exist.
    """
    bind = session.bind
    if bind:
        db_key = str(bind.url)
        cache_key = f"{db_key}_waba_v3"
        if cache_key in _ensured_dbs:
            return
        async with bind.begin() as conn:
            await conn.run_sync(TenantBase.metadata.create_all)
            # Ensure push_url column exists in whatsapp_settings
            try:
                from sqlalchemy import text
                await conn.execute(text("ALTER TABLE whatsapp_settings ADD COLUMN push_url TEXT"))
            except Exception:
                pass
        _ensured_dbs.add(cache_key)


async def save_audience_sheet(
    session: AsyncSession,
    file_name: str,
    contacts: List[Dict[str, Any]],
    uploaded_by: Optional[str] = None,
) -> WhatsAppSavedAudience:
    """
    Saves or updates an audience sheet in the tenant database.
    Deduplicates by file_name (case-insensitive) so re-uploading updates existing sheets.
    """
    await ensure_whatsapp_tables_exist(session)
    import uuid
    import time

    clean_name = file_name.strip()
    contacts_count = len(contacts)
    json_data = json.dumps(contacts)

    # Check if a sheet with the same name already exists in this tenant DB
    stmt = select(WhatsAppSavedAudience).where(func.lower(WhatsAppSavedAudience.file_name) == clean_name.lower())
    result = await session.execute(stmt)
    existing = result.scalar_one_or_none()

    if existing:
        existing.contacts_count = contacts_count
        existing.contacts_data = json_data
        if uploaded_by:
            existing.uploaded_by = uploaded_by
        existing.updated_at = datetime.utcnow()
        await session.commit()
        await session.refresh(existing)
        return existing

    sheet_id = f"sheet_{int(time.time())}_{uuid.uuid4().hex[:6]}"
    new_sheet = WhatsAppSavedAudience(
        id=sheet_id,
        file_name=clean_name,
        contacts_count=contacts_count,
        contacts_data=json_data,
        uploaded_by=uploaded_by,
        created_at=datetime.utcnow(),
    )
    session.add(new_sheet)
    await session.commit()
    await session.refresh(new_sheet)
    return new_sheet


async def get_saved_audiences(session: AsyncSession, limit: int = 50) -> List[WhatsAppSavedAudience]:
    """Retrieves all saved audience sheets for the active tenant, most recent first."""
    await ensure_whatsapp_tables_exist(session)
    stmt = (
        select(WhatsAppSavedAudience)
        .order_by(WhatsAppSavedAudience.updated_at.desc(), WhatsAppSavedAudience.created_at.desc())
        .limit(limit)
    )
    result = await session.execute(stmt)
    return list(result.scalars().all())


async def delete_saved_audience(session: AsyncSession, audience_id: str) -> bool:
    """Deletes a saved audience sheet by ID from the tenant database."""
    await ensure_whatsapp_tables_exist(session)
    stmt = select(WhatsAppSavedAudience).where(WhatsAppSavedAudience.id == audience_id)
    result = await session.execute(stmt)
    sheet = result.scalar_one_or_none()
    if not sheet:
        return False
    await session.delete(sheet)
    await session.commit()
    return True



async def get_scheduled_campaigns(session: AsyncSession) -> List[WhatsAppCampaign]:
    """Fetches all campaigns marked with status 'scheduled' for the active tenant."""
    await ensure_whatsapp_tables_exist(session)
    stmt = (
        select(WhatsAppCampaign)
        .where(WhatsAppCampaign.status == "scheduled")
        .order_by(desc(WhatsAppCampaign.created_at))
    )
    result = await session.execute(stmt)
    return list(result.scalars().all())


async def get_campaign_history(
    session: AsyncSession, skip: int = 0, limit: int = 100
) -> List[WhatsAppCampaign]:
    """
    Fetches completed or failed campaign broadcast history for the active tenant.
    Auto-syncs legacy ERP records if tenant DB is currently empty.
    """
    await ensure_whatsapp_tables_exist(session)

    # Check if tenant has records; if 0, auto-sync legacy ERP logs so existing records are not vanished
    count_stmt = select(func.count(WhatsAppCampaign.id))
    count_res = await session.execute(count_stmt)
    total_local = count_res.scalar() or 0

    if total_local == 0:
        bind = session.bind
        db_key = str(bind.url) if bind else "default"
        lock = _get_tenant_backfill_lock(db_key)
        async with lock:
            # Re-check under lock in case another concurrent request just completed the backfill
            recheck_res = await session.execute(count_stmt)
            if (recheck_res.scalar() or 0) == 0:
                try:
                    logger.info("Tenant has 0 local WhatsApp campaigns. Running initial backfill from ERP...")
                    await sync_legacy_erp_campaigns(session)
                except Exception as e:
                    logger.warning(f"ERP initial backfill warning: {e}")
                    await session.rollback()
            else:
                logger.info("Initial ERP backfill already completed by another concurrent worker.")

    stmt = (
        select(WhatsAppCampaign)
        .where(WhatsAppCampaign.status != "scheduled")
        .order_by(desc(WhatsAppCampaign.created_at))
        .offset(skip)
        .limit(limit)
    )
    result = await session.execute(stmt)
    campaigns = list(result.scalars().all())

    # Guarantee delivered_count and read_count are synchronized with recipient records
    if campaigns:
        camp_ids = [c.campaign_id for c in campaigns]
        from sqlalchemy import case
        recs_stmt = (
            select(
                WhatsAppRecipient.campaign_id,
                func.sum(case((func.lower(WhatsAppRecipient.status).in_(["delivered", "read"]), 1), else_=0)),
                func.sum(case((func.lower(WhatsAppRecipient.status) == "read", 1), else_=0)),
            )
            .where(WhatsAppRecipient.campaign_id.in_(camp_ids))
            .group_by(WhatsAppRecipient.campaign_id)
        )
        stats = (await session.execute(recs_stmt)).all()
        stats_map = {row[0]: (int(row[1] or 0), int(row[2] or 0)) for row in stats}
        for c in campaigns:
            if c.campaign_id in stats_map:
                deliv, rd = stats_map[c.campaign_id]
                if deliv > (c.delivered_count or 0):
                    c.delivered_count = deliv
                if rd > (c.read_count or 0):
                    c.read_count = rd

    return campaigns


async def get_campaign_by_id(session: AsyncSession, campaign_id: str) -> WhatsAppCampaign:
    """Fetches full campaign record including all recipients."""
    await ensure_whatsapp_tables_exist(session)
    stmt = (
        select(WhatsAppCampaign)
        .options(selectinload(WhatsAppCampaign.recipients))
        .where(WhatsAppCampaign.campaign_id == campaign_id)
    )
    result = await session.execute(stmt)
    campaign = result.scalar_one_or_none()
    if not campaign:
        raise NotFoundError(f"WhatsApp campaign '{campaign_id}' not found")

    if campaign.recipients:
        deliv = sum(1 for r in campaign.recipients if (r.status or "").lower() in ("delivered", "read"))
        rd = sum(1 for r in campaign.recipients if (r.status or "").lower() == "read")
        if deliv > (campaign.delivered_count or 0):
            campaign.delivered_count = deliv
        if rd > (campaign.read_count or 0):
            campaign.read_count = rd

    return campaign


async def get_whatsapp_analytics_summary(
    session: AsyncSession,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> WhatsAppAnalyticsSummaryResponse:
    """
    Computes aggregated delivery intelligence, per-template breakdown,
    top-performing campaigns, and recent activity logs for the tenant dashboard.
    """
    await ensure_whatsapp_tables_exist(session)

    stmt = (
        select(WhatsAppCampaign)
        .where(WhatsAppCampaign.status != "scheduled")
        .order_by(desc(WhatsAppCampaign.created_at))
    )
    result = await session.execute(stmt)
    campaigns = list(result.scalars().all())

    # Auto-backfill if tenant DB is empty
    if not campaigns:
        try:
            await get_campaign_history(session, skip=0, limit=1)
            result = await session.execute(stmt)
            campaigns = list(result.scalars().all())
        except Exception:
            pass

    # Filter campaigns by date if start_date or end_date is provided
    filtered_campaigns: List[WhatsAppCampaign] = []
    for c in campaigns:
        if c.scheduled_at:
            camp_date = str(c.scheduled_at)
        elif c.created_at:
            camp_date = c.created_at.strftime("%Y-%m-%d") if hasattr(c.created_at, "strftime") else str(c.created_at)
        else:
            camp_date = ""
        camp_date_prefix = camp_date[:10] if len(camp_date) >= 10 else ""
        if start_date and camp_date_prefix and camp_date_prefix < start_date:
            continue
        if end_date and camp_date_prefix and camp_date_prefix > end_date:
            continue
        filtered_campaigns.append(c)

    total_broadcasted = 0
    total_delivered = 0
    total_read = 0
    total_failed = 0

    templates_map: Dict[str, Dict[str, int]] = {}
    top_candidates = []

    for c in filtered_campaigns:
        b_count = c.total_count or 0
        d_count = c.delivered_count or 0
        r_count = c.read_count or 0
        f_count = c.failed_count or 0

        total_broadcasted += b_count
        total_delivered += d_count
        total_read += r_count
        total_failed += f_count

        t_name = c.template_name or "Unknown"
        if t_name not in templates_map:
            templates_map[t_name] = {"total": 0, "delivered": 0, "read": 0, "failed": 0}
        templates_map[t_name]["total"] += b_count
        templates_map[t_name]["delivered"] += d_count
        templates_map[t_name]["read"] += r_count
        templates_map[t_name]["failed"] += f_count

        if b_count > 0:
            rate = round((r_count / b_count) * 100.0, 1)
            top_candidates.append(
                TopCampaignItem(
                    campaign_id=c.campaign_id,
                    template_name=t_name,
                    total_count=b_count,
                    read_count=r_count,
                    delivered_count=d_count,
                    read_rate=rate,
                )
            )

    total_sent = max(0, total_broadcasted - (total_delivered + total_failed))

    def calc_pct(val: int, base: int) -> float:
        return round((val / base) * 100.0, 1) if base > 0 else 0.0

    global_metrics = DeliveryMetrics(
        broadcasted=total_broadcasted,
        delivered=total_delivered,
        delivered_pct=calc_pct(total_delivered, total_broadcasted),
        read=total_read,
        read_pct=calc_pct(total_read, total_broadcasted),
        sent=total_sent,
        sent_pct=calc_pct(total_sent, total_broadcasted),
        failed=total_failed,
        failed_pct=calc_pct(total_failed, total_broadcasted),
    )

    templates_list: List[TemplateMetricItem] = []
    for t_name, counts in sorted(templates_map.items()):
        t_tot = counts["total"]
        t_del = counts["delivered"]
        t_rd = counts["read"]
        t_fl = counts["failed"]
        t_snt = max(0, t_tot - (t_del + t_fl))
        templates_list.append(
            TemplateMetricItem(
                template_name=t_name,
                total=t_tot,
                delivered=t_del,
                delivered_pct=calc_pct(t_del, t_tot),
                read=t_rd,
                read_pct=calc_pct(t_rd, t_tot),
                sent=t_snt,
                sent_pct=calc_pct(t_snt, t_tot),
                failed=t_fl,
                failed_pct=calc_pct(t_fl, t_tot),
            )
        )

    # Top 5 campaigns by read rate
    top_campaigns = sorted(top_candidates, key=lambda x: (x.read_rate, x.read_count), reverse=True)[:5]

    # Recent activity items from filtered campaigns
    recent_activity: List[RecentActivityItem] = []
    for c in filtered_campaigns[:10]:
        recent_activity.append(
            RecentActivityItem(
                campaign_id=c.campaign_id,
                template_name=c.template_name or "Unknown",
                recipients_count=c.total_count or 0,
                sender_name=c.sender_name or "Admin",
                launch_time=str(c.scheduled_at or c.created_at or ""),
                status=c.status or "completed",
            )
        )

    return WhatsAppAnalyticsSummaryResponse(
        global_metrics=global_metrics,
        templates=templates_list,
        top_campaigns=top_campaigns,
        recent_activity=recent_activity,
    )


async def get_whatsapp_pricing_analytics(
    session: AsyncSession,
    marketing_rate: float = 0.8634,
    utility_rate: float = 0.1350,
    auth_rate: float = 0.1350,
    markup_fee: float = 0.1000,
    gst_rate: float = 18.0,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> WhatsAppPricingAnalyticsResponse:
    """
    Computes financial billing analytics, Meta Cloud API rate breakdown,
    per-template ROI efficiency, monthly billing trends, and campaign ledger.
    """
    await ensure_whatsapp_tables_exist(session)

    # If tenant has 0 campaigns, backfill once from legacy ERP
    try:
        cnt_stmt = select(func.count(WhatsAppCampaign.id))
        res_cnt = await session.execute(cnt_stmt)
        if (res_cnt.scalar() or 0) == 0:
            await sync_legacy_erp_campaigns(session, limit=500)
    except Exception as e:
        logger.warning(f"Could not backfill campaigns for pricing analytics: {e}")

    stmt = select(WhatsAppCampaign).order_by(WhatsAppCampaign.scheduled_at.desc(), WhatsAppCampaign.id.desc())
    try:
        result = await session.execute(stmt)
        campaigns = list(result.scalars().all())
    except Exception as e:
        logger.error(f"Error reading campaigns for pricing analytics: {e}")
        campaigns = []

    def _detect_category(name: str) -> str:
        n = (name or "").lower()
        if any(k in n for k in ["otp", "auth", "code", "verify", "verification"]):
            return "AUTHENTICATION"
        if any(k in n for k in ["utility", "alert", "shipping", "order", "receipt", "delivery", "complaint", "status", "update"]):
            return "UTILITY"
        return "MARKETING"

    # Fetch recipient status aggregates per campaign to match ERP recipient-level accounting
    rec_counts_map: Dict[str, Dict[str, int]] = {}
    try:
        rec_st = select(
            WhatsAppRecipient.campaign_id,
            WhatsAppRecipient.status,
            func.count(WhatsAppRecipient.id),
        ).group_by(WhatsAppRecipient.campaign_id, WhatsAppRecipient.status)
        rec_res = await session.execute(rec_st)
        for cid, status_str, count in rec_res.all():
            cid_str = str(cid or "")
            if cid_str not in rec_counts_map:
                rec_counts_map[cid_str] = {}
            rec_counts_map[cid_str][(status_str or "").lower()] = count
    except Exception as e:
        logger.warning(f"Error fetching recipient status aggregates for pricing: {e}")

    total_broadcasted = 0
    total_sent = 0
    total_delivered = 0
    total_read = 0
    total_failed = 0
    total_meta_cost = 0.0
    total_markup = 0.0

    cat_stats: Dict[str, Dict[str, Any]] = {
        "MARKETING": {"volume": 0, "sent": 0, "delivered": 0, "read": 0, "failed": 0, "meta_cost": 0.0, "platform_markup": 0.0, "total": 0.0},
        "UTILITY": {"volume": 0, "sent": 0, "delivered": 0, "read": 0, "failed": 0, "meta_cost": 0.0, "platform_markup": 0.0, "total": 0.0},
        "AUTHENTICATION": {"volume": 0, "sent": 0, "delivered": 0, "read": 0, "failed": 0, "meta_cost": 0.0, "platform_markup": 0.0, "total": 0.0},
    }

    template_map: Dict[str, Dict[str, Any]] = {}
    monthly_map: Dict[str, Dict[str, Any]] = {}
    ledger: List[CampaignBillingItem] = []

    for c in campaigns:
        camp_date = c.scheduled_at or ""
        camp_date_prefix = camp_date[:10] if len(camp_date) >= 10 else ""

        # Date filtering
        if start_date and camp_date_prefix and camp_date_prefix < start_date:
            continue
        if end_date and camp_date_prefix and camp_date_prefix > end_date:
            continue

        template_name = c.template_name or "Unknown"

        r_map = rec_counts_map.get(str(c.campaign_id), {})
        if r_map:
            # Matches ERP exact status counting: sent + delivered + read + success
            camp_sent = (
                r_map.get("sent", 0)
                + r_map.get("delivered", 0)
                + r_map.get("read", 0)
                + r_map.get("success", 0)
            )
            camp_delivered = r_map.get("delivered", 0) + r_map.get("read", 0)
            camp_read = r_map.get("read", 0)
            camp_failed = r_map.get("failed", 0) + r_map.get("error", 0)
            camp_total = sum(r_map.values())
        else:
            camp_sent = c.success_count or 0
            camp_delivered = c.delivered_count or 0
            camp_read = c.read_count or 0
            camp_failed = c.failed_count or 0
            camp_total = c.total_count or 0

        if camp_total == 0:
            continue

        cat_key = "MARKETING"
        month_key = camp_date[:7] if len(camp_date) >= 7 else "Unknown"

        unit_rate = marketing_rate
        if cat_key == "UTILITY":
            unit_rate = utility_rate
        elif cat_key == "AUTHENTICATION":
            unit_rate = auth_rate

        billable = camp_sent if camp_sent > 0 else camp_total
        meta_cost = round(billable * unit_rate, 2)
        markup = round(billable * markup_fee, 2)
        camp_billing = round(meta_cost + markup, 2)

        total_broadcasted += camp_total
        total_sent += camp_sent
        total_delivered += camp_delivered
        total_read += camp_read
        total_failed += camp_failed
        total_meta_cost += meta_cost
        total_markup += markup

        # Category aggregates
        cat_stats[cat_key]["volume"] += camp_total
        cat_stats[cat_key]["sent"] += camp_sent
        cat_stats[cat_key]["delivered"] += camp_delivered
        cat_stats[cat_key]["read"] += camp_read
        cat_stats[cat_key]["failed"] += camp_failed
        cat_stats[cat_key]["meta_cost"] = round(cat_stats[cat_key]["meta_cost"] + meta_cost, 2)
        cat_stats[cat_key]["platform_markup"] = round(cat_stats[cat_key]["platform_markup"] + markup, 2)
        cat_stats[cat_key]["total"] = round(cat_stats[cat_key]["total"] + camp_billing, 2)

        # Template-level breakdown
        if template_name not in template_map:
            template_map[template_name] = {
                "template_name": template_name,
                "category": cat_key,
                "volume": 0,
                "delivered": 0,
                "read": 0,
                "meta_cost": 0.0,
                "platform_markup": 0.0,
                "total_cost": 0.0,
            }
        t_data = template_map[template_name]
        t_data["volume"] += camp_total
        t_data["delivered"] += camp_delivered
        t_data["read"] += camp_read
        t_data["meta_cost"] = round(t_data["meta_cost"] + meta_cost, 2)
        t_data["platform_markup"] = round(t_data["platform_markup"] + markup, 2)
        t_data["total_cost"] = round(t_data["total_cost"] + camp_billing, 2)

        # Monthly trends
        if month_key not in monthly_map:
            monthly_map[month_key] = {
                "month": month_key,
                "volume": 0,
                "meta_cost": 0.0,
                "platform_markup": 0.0,
                "subtotal": 0.0,
            }
        m_data = monthly_map[month_key]
        m_data["volume"] += camp_total
        m_data["meta_cost"] = round(m_data["meta_cost"] + meta_cost, 2)
        m_data["platform_markup"] = round(m_data["platform_markup"] + markup, 2)
        m_data["subtotal"] = round(m_data["subtotal"] + camp_billing, 2)

        # Campaign ledger
        cost_p_del = round(camp_billing / camp_delivered, 2) if camp_delivered > 0 else 0.0
        cost_p_rd = round(camp_billing / camp_read, 2) if camp_read > 0 else 0.0
        ledger.append(
            CampaignBillingItem(
                campaign_id=c.campaign_id,
                template_name=template_name,
                category=cat_key,
                sender_name=c.sender_name or "System",
                date=camp_date,
                total_contacts=camp_total,
                sent_count=camp_sent,
                delivered_count=camp_delivered,
                read_count=camp_read,
                failed_count=camp_failed,
                meta_direct_cost=meta_cost,
                platform_markup=markup,
                total_billing=camp_billing,
                cost_per_delivered=cost_p_del,
                cost_per_read=cost_p_rd,
            )
        )

    gross_subtotal = round(total_meta_cost + total_markup, 2)
    gst_amount = round(gross_subtotal * (gst_rate / 100.0), 2)
    net_billed_total = round(gross_subtotal + gst_amount, 2)

    cost_per_delivered = round(gross_subtotal / total_delivered, 2) if total_delivered > 0 else 0.0
    cost_per_read = round(gross_subtotal / total_read, 2) if total_read > 0 else 0.0
    wasted_failed_cost = round(total_failed * (marketing_rate + markup_fee), 2)

    templates_pricing: List[TemplatePricingItem] = []
    for t_name, t_info in sorted(template_map.items()):
        v = t_info["volume"]
        deliv = t_info["delivered"]
        rd = t_info["read"]
        t_cost = t_info["total_cost"]
        ratio = (rd / v) if v > 0 else 0.0
        rating = "High ROI" if ratio >= 0.5 else ("Optimal" if ratio >= 0.25 else "Needs Review")
        templates_pricing.append(
            TemplatePricingItem(
                template_name=t_name,
                category=t_info["category"],
                volume=v,
                delivered=deliv,
                read=rd,
                meta_cost=t_info["meta_cost"],
                platform_markup=t_info["platform_markup"],
                total_cost=t_cost,
                cost_per_delivered=round(t_cost / deliv, 2) if deliv > 0 else 0.0,
                cost_per_read=round(t_cost / rd, 2) if rd > 0 else 0.0,
                efficiency_rating=rating,
            )
        )

    monthly_trends: List[MonthlyBillingTrend] = []
    for m_k in sorted(monthly_map.keys()):
        m_info = monthly_map[m_k]
        sub = m_info["subtotal"]
        g = round(sub * (gst_rate / 100.0), 2)
        monthly_trends.append(
            MonthlyBillingTrend(
                month=m_k,
                volume=m_info["volume"],
                meta_cost=m_info["meta_cost"],
                platform_markup=m_info["platform_markup"],
                subtotal=sub,
                gst_amount=g,
                total_billed=round(sub + g, 2),
            )
        )

    categories_response = {
        cat: CategoryPricingStat(
            volume=cat_stats[cat]["volume"],
            sent=cat_stats[cat]["sent"],
            delivered=cat_stats[cat]["delivered"],
            read=cat_stats[cat]["read"],
            failed=cat_stats[cat]["failed"],
            meta_cost=cat_stats[cat]["meta_cost"],
            platform_markup=cat_stats[cat]["platform_markup"],
            total=cat_stats[cat]["total"],
        )
        for cat in ["MARKETING", "UTILITY", "AUTHENTICATION"]
    }

    summary_response = PricingSummary(
        total_broadcasted=total_broadcasted,
        total_sent=total_sent,
        total_delivered=total_delivered,
        total_read=total_read,
        total_failed=total_failed,
        total_meta_direct_cost=round(total_meta_cost, 2),
        total_platform_markup=round(total_markup, 2),
        gross_subtotal=gross_subtotal,
        gst_amount=gst_amount,
        net_billed_total=net_billed_total,
        cost_per_delivered=cost_per_delivered,
        cost_per_read=cost_per_read,
        wasted_failed_cost=wasted_failed_cost,
    )

    rate_card_response = RateCardConfig(
        currency="INR",
        currency_symbol="₹",
        marketing_rate=marketing_rate,
        utility_rate=utility_rate,
        auth_rate=auth_rate,
        markup_fee=markup_fee,
        gst_rate=gst_rate,
    )

    return WhatsAppPricingAnalyticsResponse(
        rate_card=rate_card_response,
        summary=summary_response,
        categories=categories_response,
        templates=templates_pricing,
        monthly_trends=monthly_trends,
        campaign_ledger=ledger,
    )



async def schedule_campaign(
    session: AsyncSession, payload: ScheduleCampaignRequest, current_user_name: str
) -> WhatsAppCampaign:
    """Schedules a new WhatsApp broadcast campaign in the tenant database."""
    await ensure_whatsapp_tables_exist(session)

    if not payload.contacts:
        raise BadRequestError("Cannot schedule campaign with empty contacts list")

    campaign_uid = f"cmp_sched_{int(datetime.utcnow().timestamp())}_{payload.template_name[:20]}"

    campaign = WhatsAppCampaign(
        campaign_id=campaign_uid,
        template_name=payload.template_name,
        language_code=payload.language_code or "en_US",
        scheduled_at=payload.scheduled_at,
        sender_name=payload.sender_name or current_user_name,
        status="scheduled",
        total_count=len(payload.contacts),
        success_count=0,
        failed_count=0,
        header_media_url=payload.header_media_url,
        body_parameters=json.dumps(payload.body_parameters) if payload.body_parameters else None,
    )
    session.add(campaign)

    # Add recipients as pending
    for c in payload.contacts:
        rec = WhatsAppRecipient(
            campaign_id=campaign_uid,
            recipient_name=c.name,
            phone_number=c.phone,
            status="Pending",
        )
        session.add(rec)

    await session.commit()
    await session.refresh(campaign)

    # Multi-tenant ERP Push: If tenant has ERP configured, push campaign log so ERP registers the wamid
    try:
        st_cfg = await get_or_create_tenant_whatsapp_settings(session)
        if st_cfg and st_cfg.receipt_mode == "external_webhook" and st_cfg.poll_url:
            await push_campaign_summary_to_erp(
                poll_url=st_cfg.poll_url,
                api_key=st_cfg.api_key or "",
                api_secret=st_cfg.api_secret or "",
                campaign=campaign,
                recipients=campaign.recipients,
                push_url=st_cfg.push_url,
            )
    except Exception as erp_push_err:
        logger.warning(f"Failed pushing broadcast log {campaign.campaign_id} to ERP: {erp_push_err}")

    return campaign


async def cancel_scheduled_campaign(session: AsyncSession, campaign_id: str) -> None:
    """Cancels or deletes a scheduled campaign from the tenant database."""
    await ensure_whatsapp_tables_exist(session)
    stmt = select(WhatsAppCampaign).where(WhatsAppCampaign.campaign_id == campaign_id)
    result = await session.execute(stmt)
    campaign = result.scalar_one_or_none()

    if not campaign:
        raise NotFoundError(f"Scheduled campaign '{campaign_id}' not found")

    if campaign.status != "scheduled":
        raise BadRequestError(f"Cannot cancel campaign with status '{campaign.status}'")

    campaign.status = "cancelled"
    await session.commit()


async def record_broadcast_log(
    session: AsyncSession, payload: RecordBroadcastLogRequest
) -> WhatsAppCampaign:
    """
    Saves an executed WhatsApp broadcast log along with contact deliveries into the tenant database.
    """
    await ensure_whatsapp_tables_exist(session)

    # Check if already exists
    stmt = select(WhatsAppCampaign).where(WhatsAppCampaign.campaign_id == payload.campaign_id)
    result = await session.execute(stmt)
    existing = result.scalar_one_or_none()

    if existing:
        existing.status = payload.status
        existing.total_count = payload.total_count
        existing.success_count = payload.success_count
        existing.delivered_count = getattr(payload, "delivered_count", 0) or existing.delivered_count or 0
        existing.read_count = getattr(payload, "read_count", 0) or existing.read_count or 0
        existing.failed_count = payload.failed_count
        existing.error = payload.error
        campaign = existing
    else:
        campaign = WhatsAppCampaign(
            campaign_id=payload.campaign_id,
            template_name=payload.template_name,
            language_code=payload.language_code or "en_US",
            scheduled_at=datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S"),
            sender_name=payload.sender_name,
            status=payload.status,
            total_count=payload.total_count,
            success_count=payload.success_count,
            delivered_count=getattr(payload, "delivered_count", 0) or 0,
            read_count=getattr(payload, "read_count", 0) or 0,
            failed_count=payload.failed_count,
            header_media_url=payload.header_media_url,
            body_parameters=json.dumps(payload.body_parameters) if payload.body_parameters else None,
            error=payload.error,
        )
        session.add(campaign)

    if payload.recipients:
        for r in payload.recipients:
            rec = WhatsAppRecipient(
                campaign_id=payload.campaign_id,
                recipient_name=r.recipient_name,
                phone_number=r.phone_number,
                status=r.status,
                message_id=r.message_id,
                error_log=r.error_log,
            )
            session.add(rec)

    await session.commit()
    await session.refresh(campaign)

    # Multi-tenant ERP Push: If tenant has ERP configured, push campaign log so ERP registers the wamid
    try:
        st_cfg = await get_or_create_tenant_whatsapp_settings(session)
        if st_cfg and st_cfg.receipt_mode == "external_webhook" and st_cfg.poll_url:
            rec_stmt = select(WhatsAppRecipient).where(WhatsAppRecipient.campaign_id == campaign.campaign_id)
            recs = list((await session.execute(rec_stmt)).scalars().all())
            await push_campaign_summary_to_erp(
                poll_url=st_cfg.poll_url,
                api_key=st_cfg.api_key or "",
                api_secret=st_cfg.api_secret or "",
                campaign=campaign,
                recipients=recs,
                push_url=st_cfg.push_url,
            )
    except Exception as erp_push_err:
        logger.warning(f"Failed pushing broadcast log {campaign.campaign_id} to ERP: {erp_push_err}")

    return campaign


async def sync_legacy_erp_campaigns(session: AsyncSession) -> Dict[str, Any]:
    """
    Fetches legacy historical campaign records from ERP and inserts any missing records
    into the active tenant database so that existing records are NOT vanished.
    """
    await ensure_whatsapp_tables_exist(session)

    st_cfg = await get_or_create_tenant_whatsapp_settings(session)
    url = st_cfg.poll_url or ""
    api_key = st_cfg.api_key or ""
    api_secret = st_cfg.api_secret or ""

    if not url:
        return {"synced_count": 0, "message": "No external ERP endpoint configured for this organization."}

    try:
        ctx = ssl._create_unverified_context()
        req = urllib.request.Request(
            url,
            headers={
                "X-API-KEY": api_key,
                "X-API-SECRET": api_secret,
                "User-Agent": "LeadLens-Backend-Sync/1.0",
            },
        )
        with urllib.request.urlopen(req, context=ctx, timeout=30) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            erp_campaigns = data.get("data", [])
    except Exception as err:
        logger.error(f"Failed to fetch legacy ERP campaign logs: {err}")
        return {"synced_count": 0, "error": str(err)}

    synced_count = 0
    seen_in_batch = set()

    # Pre-fetch existing campaign IDs to avoid redundant DB roundtrips and race conflicts
    existing_cids = set((await session.execute(select(WhatsAppCampaign.campaign_id))).scalars().all())

    for item in erp_campaigns:
        camp_id = item.get("campaign_id") or item.get("name")
        if not camp_id:
            continue
        camp_id_str = str(camp_id).strip()
        if camp_id_str in existing_cids or camp_id_str in seen_in_batch:
            continue
        seen_in_batch.add(camp_id_str)

        total_cnt = item.get("total_count", 0)
        recipients_list = item.get("recipients", [])
        if not total_cnt and recipients_list:
            total_cnt = len(recipients_list)

        campaign = WhatsAppCampaign(
            campaign_id=camp_id_str,
            template_name=item.get("template_name") or item.get("templateLayout") or "Unknown",
            language_code=item.get("language_code") or "en_US",
            scheduled_at=item.get("scheduled_at") or item.get("creation") or str(datetime.utcnow()),
            sender_name=item.get("sender_name") or item.get("owner") or "Admin",
            status=item.get("status") or "completed",
            total_count=total_cnt,
            success_count=item.get("success_count", 0),
            failed_count=item.get("failed_count", 0),
            header_media_url=item.get("header_media_url"),
            body_parameters=str(item.get("body_parameters")) if item.get("body_parameters") else None,
        )
        session.add(campaign)

        # Sync recipients if available
        for r in recipients_list:
            rec = WhatsAppRecipient(
                campaign_id=camp_id_str,
                recipient_name=r.get("recipient_name") or r.get("name"),
                phone_number=r.get("phone_number") or r.get("phone") or "",
                status=r.get("status") or "Sent",
                message_id=r.get("message_id"),
                error_log=r.get("error_log") or r.get("error"),
            )
            session.add(rec)

        synced_count += 1

    if synced_count > 0:
        try:
            await session.commit()
            logger.info(f"Successfully backfilled {synced_count} legacy ERP campaigns to tenant DB.")
        except Exception as commit_err:
            await session.rollback()
            logger.warning(f"Backfill commit warning: {commit_err}")
            return {"synced_count": 0, "error": str(commit_err)}
        logger.info(f"Successfully backfilled {synced_count} legacy ERP campaigns to tenant DB.")

    return {"synced_count": synced_count, "total_in_erp": len(erp_campaigns)}


def send_meta_whatsapp_message(
    phone: str,
    template_name: str,
    language_code: str,
    header_media_url: Optional[str] = None,
    body_parameters: Optional[List[str]] = None,
    access_token: str = "",
    phone_number_id: str = "",
    api_version: str = "v25.0",
    is_carousel: bool = False,
) -> Dict[str, Any]:
    """
    Synchronously dispatches a single template message to Meta Graph API.
    Executed in a background thread so the async event loop is never blocked.
    Includes rich logging for debugging template payload & Meta response.
    """
    digits = "".join(c for c in phone if c.isdigit())
    if digits.startswith("0") and len(digits) > 10:
        digits = digits[1:]
    if len(digits) == 10:
        digits = "91" + digits

    if len(digits) < 10:
        logger.warning(f"[Meta WA] Skipped dispatch: invalid phone digits '{digits}' (original: '{phone}').")
        return {"status": "Failed", "error": "Invalid phone number length"}

    url = f"https://graph.facebook.com/{api_version}/{phone_number_id}/messages"

    components = []
    urls = [u.strip() for u in (header_media_url or "").split(",") if u.strip()]
    is_carousel_mode = is_carousel or len(urls) > 1 or ("carousel" in template_name.lower())

    if is_carousel_mode:
        if urls:
            cards = []
            for idx, link in enumerate(urls):
                cards.append({
                    "card_index": idx,
                    "components": [{
                        "type": "header",
                        "parameters": [{"type": "image", "image": {"link": link}}]
                    }]
                })
            components.append({"type": "carousel", "cards": cards})
            logger.info(f"[Meta WA] Formatted CAROUSEL component with {len(cards)} cards for template '{template_name}'.")
        else:
            logger.warning(f"[Meta WA] Template '{template_name}' identified as carousel, but no card image URLs provided.")
    elif urls:
        components.append({
            "type": "header",
            "parameters": [{"type": "image", "image": {"link": urls[0]}}]
        })

    if body_parameters and len(body_parameters) > 0:
        components.append({
            "type": "body",
            "parameters": [{"type": "text", "text": str(p)} for p in body_parameters]
        })

    payload = {
        "messaging_product": "whatsapp",
        "to": digits,
        "type": "template",
        "template": {
            "name": template_name,
            "language": {"code": language_code or "en_US"},
        }
    }
    if components:
        payload["template"]["components"] = components

    logger.info(
        f"[Meta WA Outgoing] Recipient={digits} | Template={template_name} ({language_code}) "
        f"| is_carousel={is_carousel_mode} | cards={len(urls) if is_carousel_mode else 0} "
        f"| body_params_count={len(body_parameters) if body_parameters else 0}"
    )
    logger.info(f"[Meta WA Payload] POST {url} -> {json.dumps(payload)}")

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        },
        method="POST"
    )

    try:
        import certifi
        ctx = ssl.create_default_context(cafile=certifi.where())
    except Exception:
        try:
            ctx = ssl._create_unverified_context()
        except Exception:
            ctx = ssl.create_default_context()
            ctx.check_hostname = False
            ctx.verify_mode = ssl.CERT_NONE

    try:
        with urllib.request.urlopen(req, context=ctx, timeout=20) as resp:
            resp_body = resp.read().decode("utf-8")
            data = json.loads(resp_body)
            msg_id = None
            if data.get("messages") and len(data["messages"]) > 0:
                msg_id = data["messages"][0].get("id")
            logger.info(f"[Meta WA SUCCESS] Recipient={digits} | message_id={msg_id}")
            return {"status": "Sent", "message_id": msg_id}
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8")
        logger.error(
            f"[Meta WA FAILED] HTTP {e.code} for recipient {digits} (template: {template_name}) | "
            f"Payload: {json.dumps(payload)} | "
            f"Meta Error Response: {err_body}"
        )
        try:
            err_json = json.loads(err_body)
            msg = err_json.get("error", {}).get("message", err_body)
        except Exception:
            msg = err_body
        return {"status": "Failed", "error": msg}
    except Exception as ex:
        # Fallback with unverified context in case of local SSL verification issues
        try:
            unverified_ctx = ssl._create_unverified_context()
            with urllib.request.urlopen(req, context=unverified_ctx, timeout=20) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                msg_id = None
                if data.get("messages") and len(data["messages"]) > 0:
                    msg_id = data["messages"][0].get("id")
                return {"status": "Sent", "message_id": msg_id}
        except Exception as retry_ex:
            return {"status": "Failed", "error": str(retry_ex)}


async def execute_campaign(session: AsyncSession, campaign_id: str) -> WhatsAppCampaign:
    """
    Executes a scheduled WhatsApp campaign immediately by dispatching messages
    to the Meta Graph API and logging results in the tenant database.
    """
    import os
    import asyncio

    await ensure_whatsapp_tables_exist(session)
    stmt = (
        select(WhatsAppCampaign)
        .options(selectinload(WhatsAppCampaign.recipients))
        .where(WhatsAppCampaign.campaign_id == campaign_id)
    )
    result = await session.execute(stmt)
    campaign = result.scalar_one_or_none()
    if not campaign:
        raise NotFoundError(f"WhatsApp campaign '{campaign_id}' not found")

    if campaign.status in ["completed", "cancelled"]:
        logger.info(f"Campaign {campaign_id} already in status '{campaign.status}'. Skipping.")
        return campaign

    campaign.status = "sending"
    await session.commit()

    meta_token = os.getenv("META_ACCESS_TOKEN", "").strip()
    phone_number_id = os.getenv("PHONE_NUMBER_ID", "").strip()
    api_version = os.getenv("META_API_VERSION", "v25.0").strip()
    waba_id = os.getenv("Bre_WABA_ID", "").strip()

    # Auto-resolve carousel card images if missing from campaign
    effective_header_media_url = campaign.header_media_url
    if not effective_header_media_url and waba_id and meta_token and campaign.template_name:
        try:
            import urllib.request, ssl
            try:
                import certifi
                ctx_w = ssl.create_default_context(cafile=certifi.where())
            except Exception:
                ctx_w = ssl._create_unverified_context()

            t_url = f"https://graph.facebook.com/{api_version}/{waba_id}/message_templates?name={campaign.template_name}"
            t_req = urllib.request.Request(t_url, headers={"Authorization": f"Bearer {meta_token}"})
            with urllib.request.urlopen(t_req, context=ctx_w, timeout=10) as t_resp:
                t_json = json.loads(t_resp.read().decode("utf-8"))
                t_list = t_json.get("data", [])
                if t_list:
                    t_app = next((t for t in t_list if t.get("status") == "APPROVED"), t_list[0])
                    for comp in t_app.get("components", []):
                        if comp.get("type") == "CAROUSEL":
                            c_urls = [
                                c_sub.get("example", {}).get("header_handle", [])[0]
                                for card in comp.get("cards", [])
                                for c_sub in card.get("components", [])
                                if c_sub.get("type") == "HEADER" and c_sub.get("example", {}).get("header_handle")
                            ]
                            if c_urls:
                                effective_header_media_url = ",".join(c_urls)
                        elif comp.get("type") == "HEADER" and not effective_header_media_url:
                            h_urls = comp.get("example", {}).get("header_handle", [])
                            if h_urls:
                                effective_header_media_url = h_urls[0]
        except Exception as auto_res_err:
            logger.warning(f"Could not auto-resolve media headers for template {campaign.template_name}: {auto_res_err}")

    body_params = []
    if campaign.body_parameters:
        try:
            body_params = json.loads(campaign.body_parameters)
        except Exception:
            body_params = []

    success_count = 0
    failed_count = 0

    for rec in campaign.recipients:
        res = await asyncio.to_thread(
            send_meta_whatsapp_message,
            phone=rec.phone_number,
            template_name=campaign.template_name,
            language_code=campaign.language_code or "en_US",
            header_media_url=effective_header_media_url,
            body_parameters=body_params,
            access_token=meta_token,
            phone_number_id=phone_number_id,
            api_version=api_version,
        )
        if res.get("status") == "Sent":
            rec.status = "Sent"
            rec.message_id = res.get("message_id")
            success_count += 1
        else:
            rec.status = "Failed"
            rec.error_log = res.get("error")
            failed_count += 1

    campaign.success_count = success_count
    campaign.failed_count = failed_count
    campaign.total_count = len(campaign.recipients)
    if failed_count == 0:
        campaign.status = "completed"
    elif success_count > 0:
        campaign.status = "partially_failed"
    else:
        campaign.status = "failed"

    await session.commit()
    await session.refresh(campaign)
    logger.info(f"Campaign {campaign_id} executed: {success_count} sent, {failed_count} failed.")

    # Multi-tenant ERP Push: If tenant has ERP configured, push campaign log so ERP registers the wamid
    try:
        st_cfg = await get_or_create_tenant_whatsapp_settings(session)
        if st_cfg and st_cfg.receipt_mode == "external_webhook" and st_cfg.poll_url:
            await push_campaign_summary_to_erp(
                poll_url=st_cfg.poll_url,
                api_key=st_cfg.api_key or "",
                api_secret=st_cfg.api_secret or "",
                campaign=campaign,
                recipients=campaign.recipients,
                push_url=st_cfg.push_url,
            )
    except Exception as erp_push_err:
        logger.warning(f"Failed pushing scheduled campaign {campaign.campaign_id} to ERP: {erp_push_err}")

    return campaign


async def check_and_run_due_campaigns(session: AsyncSession) -> int:
    """
    Checks the active tenant DB for scheduled campaigns that are due in IST,
    and automatically executes them.
    """
    from datetime import timezone, timedelta
    IST = timezone(timedelta(hours=5, minutes=30))
    now_ist = datetime.now(IST)

    await ensure_whatsapp_tables_exist(session)
    stmt = (
        select(WhatsAppCampaign)
        .where(WhatsAppCampaign.status == "scheduled")
    )
    result = await session.execute(stmt)
    scheduled_campaigns = list(result.scalars().all())

    executed = 0
    for camp in scheduled_campaigns:
        if not camp.scheduled_at:
            continue
        try:
            sched_str = camp.scheduled_at.strip()
            if "+" in sched_str:
                sched_dt = datetime.fromisoformat(sched_str)
            elif "Z" in sched_str:
                sched_dt = datetime.fromisoformat(sched_str.replace("Z", "+00:00")).astimezone(IST)
            else:
                sched_dt = datetime.fromisoformat(sched_str).replace(tzinfo=IST)

            if sched_dt <= now_ist:
                # Atomically claim campaign to prevent duplicate execution across multiple Gunicorn workers
                claim_stmt = (
                    update(WhatsAppCampaign)
                    .where(WhatsAppCampaign.campaign_id == camp.campaign_id, WhatsAppCampaign.status == "scheduled")
                    .values(status="sending")
                )
                claim_res = await session.execute(claim_stmt)
                await session.commit()
                if (claim_res.rowcount or 0) == 0:
                    # Another worker process already picked it up
                    continue

                logger.info(f"Scheduled campaign {camp.campaign_id} is due for launch (scheduled: {sched_dt}, now: {now_ist}). Launching...")
                await execute_campaign(session, camp.campaign_id)
                executed += 1
        except Exception as e:
            logger.error(f"Error parsing schedule time for campaign {camp.campaign_id}: {e}")

    return executed


async def save_header_image(
    session: AsyncSession,
    file_name: str,
    file_url: str,
    file_size: Optional[int] = None,
    mime_type: Optional[str] = None,
    blob_path: Optional[str] = None,
) -> WhatsAppHeaderImage:
    """Saves uploaded Azure blob media metadata to tenant database."""
    await ensure_whatsapp_tables_exist(session)
    record = WhatsAppHeaderImage(
        file_name=file_name,
        file_url=file_url,
        file_size=file_size,
        mime_type=mime_type,
        blob_path=blob_path,
        created_at=datetime.utcnow(),
    )
    session.add(record)
    await session.commit()
    await session.refresh(record)
    return record


async def get_recent_header_images(
    session: AsyncSession, limit: int = 50
) -> List[WhatsAppHeaderImage]:
    """Fetches recent header images uploaded by the tenant."""
    await ensure_whatsapp_tables_exist(session)
    stmt = (
        select(WhatsAppHeaderImage)
        .order_by(desc(WhatsAppHeaderImage.created_at))
        .limit(limit)
    )
    res = await session.execute(stmt)
    return list(res.scalars().all())




# ---------------------------------------------------------------------------
# WABA ACCOUNT MANAGEMENT (MULTI-DEVICE SYNCHRONIZED)
# ---------------------------------------------------------------------------

def account_to_dict(acc: WhatsAppAccount) -> dict:
    return {
        "id": acc.id,
        "name": acc.name,
        "wabaId": acc.waba_id,
        "waba_id": acc.waba_id,
        "accessToken": acc.access_token,
        "access_token": acc.access_token,
        "phoneNumberId": acc.phone_number_id,
        "phone_number_id": acc.phone_number_id,
        "appId": acc.app_id,
        "app_id": acc.app_id,
        "apiVersion": acc.api_version or "v21.0",
        "api_version": acc.api_version or "v21.0",
        "isDefault": bool(acc.is_default),
        "is_default": bool(acc.is_default),
        "isActive": bool(acc.is_active),
        "is_active": bool(acc.is_active),
        "verifiedName": acc.verified_name,
        "verified_name": acc.verified_name,
        "displayPhoneNumber": acc.display_phone_number,
        "display_phone_number": acc.display_phone_number,
        "qualityRating": acc.quality_rating,
        "quality_rating": acc.quality_rating,
        "createdAt": acc.created_at.isoformat() if acc.created_at else None,
        "created_at": acc.created_at.isoformat() if acc.created_at else None,
        "updatedAt": acc.updated_at.isoformat() if acc.updated_at else None,
        "updated_at": acc.updated_at.isoformat() if acc.updated_at else None,
    }


async def get_waba_accounts(session: AsyncSession) -> List[WhatsAppAccount]:
    """Fetches all configured WABA accounts for the active tenant."""
    await ensure_whatsapp_tables_exist(session)
    stmt = select(WhatsAppAccount).order_by(desc(WhatsAppAccount.created_at))
    res = await session.execute(stmt)
    return list(res.scalars().all())


async def save_waba_account(session: AsyncSession, payload: WabaAccountPayload) -> WhatsAppAccount:
    """Saves or updates a WABA account in the active tenant DB."""
    await ensure_whatsapp_tables_exist(session)

    waba_id = (payload.wabaId or payload.waba_id or "").strip()
    access_token = (payload.accessToken or payload.access_token or "").strip()
    phone_number_id = (payload.phoneNumberId or payload.phone_number_id or None)
    if phone_number_id:
        phone_number_id = phone_number_id.strip()
    app_id = (payload.appId or payload.app_id or None)
    if app_id:
        app_id = app_id.strip()
    api_version = (payload.apiVersion or payload.api_version or "v21.0").strip()

    is_default = payload.isDefault if payload.isDefault is not None else payload.is_default
    is_active = payload.isActive if payload.isActive is not None else payload.is_active

    verified_name = payload.verifiedName or payload.verified_name
    display_phone_number = payload.displayPhoneNumber or payload.display_phone_number
    quality_rating = payload.qualityRating or payload.quality_rating

    account_id = payload.id.strip() if payload.id else None

    existing = None
    if account_id:
        stmt = select(WhatsAppAccount).where(WhatsAppAccount.id == account_id)
        res = await session.execute(stmt)
        existing = res.scalars().first()

    now = datetime.utcnow()
    count_stmt = select(func.count()).select_from(WhatsAppAccount)
    total_existing = (await session.execute(count_stmt)).scalar() or 0

    if existing:
        existing.name = payload.name.strip()
        existing.waba_id = waba_id
        existing.access_token = access_token
        existing.phone_number_id = phone_number_id
        existing.app_id = app_id
        existing.api_version = api_version
        if is_default is not None:
            existing.is_default = bool(is_default)
        if is_active is not None:
            existing.is_active = bool(is_active)
        if verified_name is not None:
            existing.verified_name = verified_name
        if display_phone_number is not None:
            existing.display_phone_number = display_phone_number
        if quality_rating is not None:
            existing.quality_rating = quality_rating
        existing.updated_at = now
        target_account = existing
    else:
        import uuid
        new_id = account_id or f"waba_{int(now.timestamp())}_{uuid.uuid4().hex[:6]}"
        is_first = (total_existing == 0)
        target_account = WhatsAppAccount(
            id=new_id,
            name=payload.name.strip(),
            waba_id=waba_id,
            access_token=access_token,
            phone_number_id=phone_number_id,
            app_id=app_id,
            api_version=api_version,
            is_default=bool(is_default) if is_default is not None else is_first,
            is_active=bool(is_active) if is_active is not None else is_first,
            verified_name=verified_name,
            display_phone_number=display_phone_number,
            quality_rating=quality_rating,
            created_at=now,
            updated_at=now,
        )
        session.add(target_account)

    if target_account.is_active:
        await session.execute(
            update(WhatsAppAccount)
            .where(WhatsAppAccount.id != target_account.id)
            .values(is_active=False)
        )
    if target_account.is_default:
        await session.execute(
            update(WhatsAppAccount)
            .where(WhatsAppAccount.id != target_account.id)
            .values(is_default=False)
        )

    await session.commit()
    await session.refresh(target_account)
    return target_account


async def set_active_waba_account(session: AsyncSession, account_id: str) -> WhatsAppAccount:
    """Sets a specific account as active and deactivates all others."""
    await ensure_whatsapp_tables_exist(session)
    stmt = select(WhatsAppAccount).where(WhatsAppAccount.id == account_id)
    res = await session.execute(stmt)
    acc = res.scalars().first()
    if not acc:
        raise NotFoundError(f"WABA account '{account_id}' not found.")

    await session.execute(
        update(WhatsAppAccount)
        .where(WhatsAppAccount.id != account_id)
        .values(is_active=False)
    )
    acc.is_active = True
    acc.updated_at = datetime.utcnow()
    await session.commit()
    await session.refresh(acc)
    return acc


async def delete_waba_account(session: AsyncSession, account_id: str) -> bool:
    """Deletes an account, and if it was active, sets the next available account as active."""
    await ensure_whatsapp_tables_exist(session)
    stmt = select(WhatsAppAccount).where(WhatsAppAccount.id == account_id)
    res = await session.execute(stmt)
    acc = res.scalars().first()
    if not acc:
        raise NotFoundError(f"WABA account '{account_id}' not found.")

    was_active = acc.is_active
    await session.delete(acc)
    await session.commit()

    if was_active:
        stmt_next = select(WhatsAppAccount).order_by(desc(WhatsAppAccount.created_at))
        res_next = await session.execute(stmt_next)
        next_acc = res_next.scalars().first()
        if next_acc:
            next_acc.is_active = True
            await session.commit()

    return True


# ---------------------------------------------------------------------------
# RECEIPT POLLING & META WEBHOOK PROCESSING
# ---------------------------------------------------------------------------

async def get_or_create_tenant_whatsapp_settings(session: AsyncSession) -> WhatsAppSettings:
    """
    Retrieves or initializes the tenant's persistent WhatsApp settings from PostgreSQL.
    Guarantees every organization has its own isolated ERP credentials and tracking mode.
    """
    await ensure_whatsapp_tables_exist(session)
    stmt = select(WhatsAppSettings).order_by(WhatsAppSettings.id.asc()).limit(1)
    res = await session.execute(stmt)
    settings_obj = res.scalar_one_or_none()
    if not settings_obj:
        settings_obj = WhatsAppSettings(
            receipt_mode="direct_meta_webhook",
            poll_url="",
            push_url="",
            auth_header_name="X-API-KEY",
            api_key="",
            api_secret="",
            enabled=False,
            last_sync_status="Active",
            last_sync_message="Direct Meta Webhook ready",
        )
        session.add(settings_obj)
        await session.commit()
        await session.refresh(settings_obj)
    return settings_obj


async def push_campaign_summary_to_erp(
    poll_url: str,
    api_key: str,
    api_secret: str,
    campaign: WhatsAppCampaign,
    recipients: Optional[List[WhatsAppRecipient]] = None,
    push_url: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Pushes campaign summary and recipient list with wamid to the tenant's ERP endpoint.
    If push_url is specified, uses that URL directly.
    Else if poll_url contains 'get_campaign_logs', replaces with 'create_campaign_log' (backward compatibility).
    Else uses poll_url directly for standard REST POST.
    """
    target_url = (push_url or "").strip()
    if not target_url:
        target_url = (poll_url or "").strip()
        if "get_campaign_logs" in target_url:
            target_url = target_url.replace("get_campaign_logs", "create_campaign_log")

    if not target_url or not api_key:
        logger.warning("[ERP_PUSH] ERP URL or API key missing. Skipping push to ERP.")
        return {"status": False, "message": "ERP credentials missing"}

    create_url = target_url

    headers = {
        "X-API-KEY": api_key,
        "X-API-SECRET": api_secret,
        "Content-Type": "application/json",
        "User-Agent": "LeadLens-Backend-Sync/1.0",
    }

    recs_list = recipients if recipients is not None else (campaign.recipients or [])
    recipients_log = []
    for r in recs_list:
        ph = getattr(r, "phone_number", "") or ""
        clean_digits = "".join(c for c in ph if c.isdigit())
        ten_digit = clean_digits[-10:] if len(clean_digits) >= 10 else clean_digits
        status_val = getattr(r, "status", "Sent") or "Sent"
        rec_status = "Sent" if status_val.lower() in ("sent", "delivered", "read", "success") else "Failed"
        recipients_log.append({
            "recipient_name": getattr(r, "recipient_name", None) or "Contact",
            "phone_number": ten_digit,
            "status": rec_status,
            "message_id": getattr(r, "message_id", None),
            "error_log": getattr(r, "error_log", None),
        })

    payload = {
        "campaign_id": campaign.campaign_id,
        "template_name": campaign.template_name,
        "language_code": campaign.language_code or "en_US",
        "scheduled_at": str(campaign.scheduled_at or datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")),
        "sender_name": campaign.sender_name or "System",
        "status": (campaign.status or "completed").capitalize(),
        "total_count": campaign.total_count or len(recipients_log),
        "success_count": campaign.success_count or len([r for r in recipients_log if r["status"] == "Sent"]),
        "failed_count": campaign.failed_count or len([r for r in recipients_log if r["status"] == "Failed"]),
        "header_media_url": campaign.header_media_url,
        "body_parameters": campaign.body_parameters,
        "warriors": None,
        "recipients": recipients_log,
    }

    try:
        import httpx
        async with httpx.AsyncClient(verify=False, timeout=25.0) as client:
            resp = await client.post(create_url, json=payload, headers=headers)
            logger.info(f"[ERP_PUSH] Pushed campaign {campaign.campaign_id} to ERP ({create_url}). HTTP status: {resp.status_code}")
            return {"status": resp.status_code in (200, 201), "status_code": resp.status_code}
    except Exception as exc:
        logger.error(f"[ERP_PUSH] Error pushing campaign {campaign.campaign_id} to ERP: {exc}")
        return {"status": False, "error": str(exc)}


async def get_tenant_receipt_polling_config(session: AsyncSession) -> ReceiptPollingConfigResponse:
    """
    Returns the persistent receipt tracking/polling configuration and live delivery metrics
    for the active tenant organization.
    """
    await ensure_whatsapp_tables_exist(session)
    settings_obj = await get_or_create_tenant_whatsapp_settings(session)

    st_last = select(func.max(WhatsAppRecipient.delivered_at))
    last_act = (await session.execute(st_last)).scalar()

    st_count = select(func.count(WhatsAppRecipient.id)).where(WhatsAppRecipient.status.in_(["Delivered", "Read"]))
    del_count = (await session.execute(st_count)).scalar() or 0

    return ReceiptPollingConfigResponse(
        poll_url=settings_obj.poll_url or "",
        polling_url=settings_obj.poll_url or "",
        push_url=settings_obj.push_url or "",
        enabled=bool(settings_obj.enabled),
        auth_header_name=settings_obj.auth_header_name or "X-API-KEY",
        api_key=settings_obj.api_key or "",
        api_secret=settings_obj.api_secret or "",
        last_synced_at=last_act.isoformat() if last_act else (settings_obj.last_synced_at.isoformat() if settings_obj.last_synced_at else None),
        last_sync_status=settings_obj.last_sync_status or "Active",
        last_sync_message=settings_obj.last_sync_message or "Direct Meta Webhook active and receiving receipts",
        last_sync_count=del_count,
        is_custom=bool(settings_obj.poll_url),
        receipt_mode=settings_obj.receipt_mode or "direct_meta_webhook",
        details={
            "poll_url": settings_obj.poll_url,
            "push_url": settings_obj.push_url,
            "receipt_mode": settings_obj.receipt_mode,
            "enabled": settings_obj.enabled,
        },
    )


async def save_tenant_receipt_polling_config(
    session: AsyncSession, payload: ReceiptPollingConfigRequest
) -> ReceiptPollingConfigResponse:
    """
    Saves or updates custom receipt polling configuration (URL, auth headers, credentials)
    persistently in PostgreSQL for the active tenant organization.
    """
    await ensure_whatsapp_tables_exist(session)
    settings_obj = await get_or_create_tenant_whatsapp_settings(session)

    poll_url = (payload.poll_url or payload.polling_url or "").strip()
    receipt_mode = payload.receipt_mode or ("external_webhook" if poll_url else "direct_meta_webhook")

    settings_obj.poll_url = poll_url
    if payload.push_url is not None:
        settings_obj.push_url = payload.push_url.strip()
    settings_obj.receipt_mode = receipt_mode
    if payload.enabled is not None:
        settings_obj.enabled = payload.enabled
    if payload.auth_header_name:
        settings_obj.auth_header_name = payload.auth_header_name.strip()
    if payload.api_key is not None:
        settings_obj.api_key = payload.api_key.strip()
    if payload.api_secret is not None:
        settings_obj.api_secret = payload.api_secret.strip()
    settings_obj.last_synced_at = datetime.utcnow()
    settings_obj.last_sync_status = "Saved"
    settings_obj.last_sync_message = "Configuration saved successfully"

    await session.commit()
    await session.refresh(settings_obj)
    return await get_tenant_receipt_polling_config(session)


async def poll_and_sync_tenant_receipts(session: AsyncSession) -> Dict[str, Any]:
    """
    Triggers an immediate polling and synchronization cycle from the tenant's configured endpoint,
    or recalibrates existing delivery logs.
    Handles both ERP schema and direct Meta Webhook schema.
    """
    await ensure_whatsapp_tables_exist(session)
    settings_obj = await get_or_create_tenant_whatsapp_settings(session)
    poll_url = settings_obj.poll_url

    updated_delivered = 0
    updated_read = 0
    updated_failed = 0
    synced_recipients = 0

    if poll_url and settings_obj.receipt_mode == "external_webhook":
        try:
            req_headers = {
                settings_obj.auth_header_name or "X-API-KEY": settings_obj.api_key or "",
                "Content-Type": "application/json",
                "User-Agent": "LeadLens-Backend-Sync/1.0",
            }
            if settings_obj.api_secret:
                req_headers["X-API-SECRET"] = settings_obj.api_secret

            import asyncio
            def _fetch_erp():
                req = urllib.request.Request(poll_url, headers=req_headers)
                ctx = ssl._create_unverified_context()
                with urllib.request.urlopen(req, context=ctx, timeout=30) as resp:
                    return resp.read().decode("utf-8")

            raw_text = await asyncio.to_thread(_fetch_erp)
            data = json.loads(raw_text)

            erp_campaigns = []
            if isinstance(data, dict):
                if isinstance(data.get("data"), list):
                    erp_campaigns = data.get("data")
                elif isinstance(data.get("message"), dict) and isinstance(data.get("message", {}).get("data"), list):
                    erp_campaigns = data["message"]["data"]
                elif "entry" in data:
                    await process_meta_webhook_payload(session, data)

            if erp_campaigns:
                rec_stmt = select(WhatsAppRecipient)
                local_recs = (await session.execute(rec_stmt)).scalars().all()

                wamid_map = {r.message_id: r for r in local_recs if r.message_id}
                camp_phone_map = {
                    (r.campaign_id, "".join(c for c in (r.phone_number or "") if c.isdigit())[-10:]): r
                    for r in local_recs
                }

                erp_camp_ids = set()
                for erp_camp in erp_campaigns:
                    erp_cid = str(erp_camp.get("campaign_id") or erp_camp.get("name") or "")
                    if erp_cid:
                        erp_camp_ids.add(erp_cid)
                    erp_recipients = erp_camp.get("recipients", [])

                    for erp_r in erp_recipients:
                        erp_status = (erp_r.get("status") or "").strip().lower()
                        erp_wamid = erp_r.get("message_id")
                        erp_phone = "".join(c for c in str(erp_r.get("phone_number") or erp_r.get("phone") or "") if c.isdigit())[-10:]

                        matched_rec = None
                        if erp_wamid and erp_wamid in wamid_map:
                            matched_rec = wamid_map[erp_wamid]
                        elif (erp_cid, erp_phone) in camp_phone_map:
                            matched_rec = camp_phone_map[(erp_cid, erp_phone)]

                        if matched_rec:
                            curr_status = (matched_rec.status or "").lower()
                            if erp_status == "read" and curr_status != "read":
                                matched_rec.status = "Read"
                                matched_rec.read_at = matched_rec.read_at or datetime.utcnow()
                                matched_rec.delivered_at = matched_rec.delivered_at or datetime.utcnow()
                                updated_read += 1
                                synced_recipients += 1
                            elif erp_status in ("delivered", "read") and curr_status not in ("delivered", "read"):
                                matched_rec.status = "Delivered"
                                matched_rec.delivered_at = matched_rec.delivered_at or datetime.utcnow()
                                updated_delivered += 1
                                synced_recipients += 1
                            elif erp_status in ("failed", "error") and curr_status != "failed":
                                matched_rec.status = "Failed"
                                matched_rec.error_log = erp_r.get("error_log") or erp_r.get("error")
                                updated_failed += 1
                                synced_recipients += 1

                # Back-push any local campaigns missing from ERP
                all_local_camps = (await session.execute(select(WhatsAppCampaign).options(selectinload(WhatsAppCampaign.recipients)))).scalars().all()
                for l_camp in all_local_camps:
                    if l_camp.campaign_id not in erp_camp_ids and l_camp.recipients:
                        logger.info(f"[ERP_SYNC] Auto back-pushing missing local campaign {l_camp.campaign_id} to ERP...")
                        await push_campaign_summary_to_erp(
                            poll_url=poll_url,
                            api_key=settings_obj.api_key or "",
                            api_secret=settings_obj.api_secret or "",
                            campaign=l_camp,
                            recipients=l_camp.recipients
                        )

            settings_obj.last_synced_at = datetime.utcnow()
            settings_obj.last_sync_status = "Active"
            settings_obj.last_sync_message = f"Synchronized {synced_recipients} receipt updates from ERP"
        except Exception as e:
            logger.warning(f"Polling from external URL '{poll_url}' failed: {e}")
            settings_obj.last_sync_status = "Error"
            settings_obj.last_sync_message = str(e)
            try:
                await session.rollback()
            except Exception:
                pass

    # Recalculate all campaign aggregates to ensure exact consistency
    c_stmt = select(WhatsAppCampaign)
    c_res = await session.execute(c_stmt)
    campaigns = c_res.scalars().all()
    for camp in campaigns:
        recs_stmt = select(WhatsAppRecipient).where(WhatsAppRecipient.campaign_id == camp.campaign_id)
        recs = (await session.execute(recs_stmt)).scalars().all()
        if recs:
            camp.delivered_count = sum(1 for r in recs if (r.status or "").lower() in ("delivered", "read"))
            camp.read_count = sum(1 for r in recs if (r.status or "").lower() == "read")
            camp.failed_count = sum(1 for r in recs if (r.status or "").lower() == "failed")
            camp.success_count = sum(1 for r in recs if (r.status or "").lower() in ("sent", "delivered", "read"))
            updated_delivered += camp.delivered_count
            updated_read += camp.read_count

    await session.commit()
    return {
        "success": True,
        "message": "Delivery and read receipts synchronized successfully.",
        "synced_recipients": synced_recipients,
        "updated_delivered": updated_delivered,
        "updated_read": updated_read,
        "updated_failed": updated_failed,
        "total_campaigns_checked": len(campaigns),
        "synced_from_url": poll_url or "direct_meta_webhook",
    }


async def process_meta_webhook_payload(
    session: AsyncSession,
    payload: Dict[str, Any],
) -> Dict[str, Any]:
    """
    Parses and ingests incoming Meta WhatsApp Cloud API webhook notifications.
    Processes:
    1. 'statuses' -> message delivery receipts (sent, delivered, read, failed)
    2. 'messages' -> incoming replies from leads/contacts
    Updates WhatsAppRecipient records and recalculates WhatsAppCampaign statistics.
    """
    await ensure_whatsapp_tables_exist(session)

    entries = payload.get("entry", [])
    if not entries:
        return {"processed": 0, "status": "no_entries"}

    updated_recipients = 0
    campaign_ids_to_update = set()

    for entry in entries:
        changes = entry.get("changes", [])
        for change in changes:
            field = change.get("field")
            if field and field != "messages":
                continue

            value = change.get("value", {})
            statuses = value.get("statuses", [])

            for st in statuses:
                wamid = st.get("id")
                status_str = (st.get("status") or "").lower()
                raw_ts = st.get("timestamp")

                dt_ts = None
                if raw_ts:
                    try:
                        dt_ts = datetime.fromtimestamp(int(raw_ts), tz=timezone.utc)
                    except Exception:
                        dt_ts = datetime.utcnow()
                else:
                    dt_ts = datetime.utcnow()

                if not wamid:
                    continue

                # 1. Lookup by Meta Message ID (wamid)
                stmt = select(WhatsAppRecipient).where(WhatsAppRecipient.message_id == wamid)
                res = await session.execute(stmt)
                rec = res.scalar_one_or_none()

                # 2. Fallback lookup by recipient phone number if message_id wasn't captured initially
                if not rec:
                    recipient_id = st.get("recipient_id")
                    if recipient_id:
                        clean_digits = "".join(c for c in recipient_id if c.isdigit())
                        suffix = clean_digits[-10:] if len(clean_digits) >= 10 else clean_digits
                        if suffix:
                            stmt_p = (
                                select(WhatsAppRecipient)
                                .where(WhatsAppRecipient.phone_number.contains(suffix))
                                .order_by(WhatsAppRecipient.id.desc())
                                .limit(1)
                            )
                            res_p = await session.execute(stmt_p)
                            rec = res_p.scalar_one_or_none()
                            if rec and not rec.message_id:
                                rec.message_id = wamid

                if rec:
                    campaign_ids_to_update.add(rec.campaign_id)
                    if status_str == "delivered":
                        # Do not downgrade 'Read' to 'Delivered'
                        if (rec.status or "").lower() != "read":
                            rec.status = "Delivered"
                        if not rec.delivered_at:
                            rec.delivered_at = dt_ts
                        updated_recipients += 1
                    elif status_str == "read":
                        rec.status = "Read"
                        rec.read_at = dt_ts
                        if not rec.delivered_at:
                            rec.delivered_at = dt_ts
                        updated_recipients += 1
                    elif status_str == "sent":
                        if (rec.status or "").lower() not in ["delivered", "read"]:
                            rec.status = "Sent"
                    elif status_str == "failed":
                        rec.status = "Failed"
                        errors = st.get("errors", [])
                        err_msg = json.dumps(errors) if errors else "Delivery failed reported by Meta"
                        rec.error_log = err_msg
                        updated_recipients += 1

            # Check for incoming replies from leads
            messages = value.get("messages", [])
            for msg in messages:
                from_num = msg.get("from")
                msg_type = msg.get("type")
                text_body = ""
                if msg_type == "text":
                    text_body = msg.get("text", {}).get("body", "")
                elif msg_type == "button":
                    text_body = msg.get("button", {}).get("text", "")
                elif msg_type == "interactive":
                    text_body = msg.get("interactive", {}).get("button_reply", {}).get("title", "")

                logger.info(f"[Meta WA Incoming Reply] From={from_num} | Type={msg_type} | Body='{text_body}'")

    # Recalculate campaign summary metrics for all touched campaigns
    for c_id in campaign_ids_to_update:
        c_stmt = select(WhatsAppCampaign).where(WhatsAppCampaign.campaign_id == c_id)
        c_res = await session.execute(c_stmt)
        campaign = c_res.scalar_one_or_none()
        if campaign:
            recs_stmt = select(WhatsAppRecipient).where(WhatsAppRecipient.campaign_id == c_id)
            recs_res = await session.execute(recs_stmt)
            all_recs = recs_res.scalars().all()

            calc_delivered = sum(1 for r in all_recs if (r.status or "").lower() in ("delivered", "read"))
            calc_read = sum(1 for r in all_recs if (r.status or "").lower() == "read")
            calc_failed = sum(1 for r in all_recs if (r.status or "").lower() == "failed")
            calc_success = sum(1 for r in all_recs if (r.status or "").lower() in ("sent", "delivered", "read"))

            campaign.delivered_count = max(campaign.delivered_count or 0, calc_delivered)
            campaign.read_count = max(campaign.read_count or 0, calc_read)
            campaign.failed_count = max(campaign.failed_count or 0, calc_failed)
            campaign.success_count = max(campaign.success_count or 0, calc_success)
            campaign.updated_at = datetime.utcnow()

    await session.commit()
    logger.info(
        f"[Meta Webhook Ingest] Successfully updated {updated_recipients} recipient logs across {len(campaign_ids_to_update)} campaigns."
    )
    return {
        "status": "ok",
        "updated_recipients": updated_recipients,
        "campaigns": list(campaign_ids_to_update),
    }
