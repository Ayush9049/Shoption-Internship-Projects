import os
import uuid
import random
from datetime import datetime, timedelta, timezone
from typing import Optional, List, Dict, Any, Tuple, Set
from fastapi import UploadFile
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, func
from sqlalchemy.orm import joinedload

from app.core.datetime_utils import now_ist, to_ist, IST

from app.modules.organizations.models import Organization, OrganizationStatus
from app.modules.payment_flow.models import (
    Plan, Feature, PlanFeature, PlanPricing, BillingCycle, PlanStatus,
    Subscription, Payment, SubscriptionStatus, PaymentStatus, OrganizationPlanQuota,
    Cart, CartItem, GSTRate
)
from app.modules.payment_flow.schemas import (
    PlanCreateRequest, PlanUpdateRequest, GSTRateResponse,
    CartItemInput, CartCalculateRequest, CartCalculateResponse, CartCalculatedItem,
    CartSaveRequest, CartResponse, CartItemModifyRequest,
    PublicCheckoutRequest, PublicCheckoutResponse,
    SubscribedProductItem, TransactionItem, AccountReviewStatus, AccountStats,
    OrganizationAccountSummary, OnboardingStatusResponse, InvoiceItemDetail, InvoiceDetailsResponse,
    PlanQuotaOverviewItem, PlanQuotasOverviewResponse, AssignedPlanTag,
    UserPlanAssignmentItem, UserPlanAssignmentPaginatedResponse,
    BulkAssignPlanRequest, BulkAssignPlanResponse,
    RenewalDurationOption, PlanRenewalPreviewResponse,
    PlanRenewalRequest, PlanRenewalResponse
)
from app.shared.email.interface import EmailServiceInterface
from app.modules.hierarchy.service import check_permission, get_subtree_user_ids
from app.modules.tenant_users.models import User, TenantUserStatus
from app.shared.storage.azure_storage import storage_service
from app.shared.exceptions import ForbiddenError, NotFoundError, ValidationError, ConflictError, UnprocessableEntityError


# ==========================================
# FIXED GST RATES & SEED DATA FUNCTION
# ==========================================

FIXED_GST_RATES: List[Dict[str, Any]] = [
    {"title": "Non-GST", "gst_treatment": "Non-GST", "company": "LeadLens", "value": 0.0, "is_enabled": True},
    {"title": "Exempted", "gst_treatment": "Exempted", "company": "LeadLens", "value": 0.0, "is_enabled": True},
    {"title": "Nil-Rated", "gst_treatment": "Nil-Rated", "company": "LeadLens", "value": 0.0, "is_enabled": True},
    {"title": "GST 5%", "gst_treatment": "Taxable", "company": "LeadLens", "value": 5.0, "is_enabled": True},
    {"title": "GST 12%", "gst_treatment": "Taxable", "company": "LeadLens", "value": 12.0, "is_enabled": True},
    {"title": "GST 18%", "gst_treatment": "Taxable", "company": "LeadLens", "value": 18.0, "is_enabled": True},
    {"title": "GST 28%", "gst_treatment": "Taxable", "company": "LeadLens", "value": 28.0, "is_enabled": True},
]


async def seed_fixed_gst_rates(master_db: AsyncSession) -> None:
    """
    Seeds standard platform fixed GST rates into master DB if not already present.
    """
    now = now_ist()
    stmt_titles = select(GSTRate.title)
    existing_titles = set((await master_db.execute(stmt_titles)).scalars().all())

    added_any = False
    for rate_data in FIXED_GST_RATES:
        if rate_data["title"] not in existing_titles:
            gst = GSTRate(
                title=rate_data["title"],
                gst_treatment=rate_data["gst_treatment"],
                company=rate_data["company"],
                value=rate_data["value"],
                is_enabled=rate_data["is_enabled"],
                created_at=now,
                updated_at=now,
            )
            master_db.add(gst)
            added_any = True

    if added_any:
        await master_db.commit()


async def list_gst_rates(master_db: AsyncSession, only_enabled: bool = True) -> List[Dict[str, Any]]:
    """
    Returns all fixed GST rates from master DB.
    """
    await seed_fixed_gst_rates(master_db)
    stmt = select(GSTRate).order_by(GSTRate.value.asc(), GSTRate.id.asc())
    if only_enabled:
        stmt = stmt.where(GSTRate.is_enabled == True)
    res = await master_db.execute(stmt)
    rates = list(res.scalars().all())
    return [
        {
            "id": r.id,
            "title": r.title,
            "gst_treatment": r.gst_treatment,
            "company": r.company,
            "value": float(r.value),
            "is_enabled": r.is_enabled,
        }
        for r in rates
    ]


async def seed_plans_and_pricing(master_db: AsyncSession) -> None:
    """
    Seeds initial plans, features, plan-feature associations, and pricing grid in the Master Database.
    Idempotent: Safe to execute repeatedly on app startup without duplicating rows.
    """
    # 0. Seed fixed GST rates
    await seed_fixed_gst_rates(master_db)
    stmt_gst18 = select(GSTRate).where(GSTRate.title == "GST 18%")
    gst_18 = (await master_db.execute(stmt_gst18)).scalar_one_or_none()
    default_gst_id = gst_18.id if gst_18 else None

    # 1. Features list
    features_data = [
        {"key": "call_sync", "description": "Sync call logs from device"},
        {"key": "admin_dashboard", "description": "Access AdminLeadlens dashboard"},
        {"key": "app_access_main", "description": "LeadLens calling app access"},
        {"key": "call_recording", "description": "Record and upload calls"},
        {"key": "auto_dialer", "description": "Auto dialer"},
        {"key": "app_access_extension", "description": "LeadLens Extension app access"},
        {"key": "sentiment_analysis", "description": "Call sentiment analysis"},
        {"key": "ai_sales_insights", "description": "AI sales performance insights"},
        # Plan Builder Modules (Owner Portal & Pricing)
        {"key": "auto_manual_dialer", "description": "Auto & Manual Dialer"},
        {"key": "inbound_outbound_calling", "description": "Inbound & Outbound Calling"},
        {"key": "call_recording_playback", "description": "Call Recording & Playback"},
        {"key": "call_disposition_notes", "description": "Call Disposition & Notes"},
        {"key": "lead_management", "description": "Lead Management"},
        {"key": "call_analytics_insights", "description": "Call Analytics & Insights"},
        {"key": "ai_sentiment_analysis", "description": "AI Sentiment Analysis"},
        {"key": "call_summaries", "description": "Call Summaries"},
        {"key": "team_campaign_performance", "description": "Team & Campaign Performance"},
    ]

    for item in features_data:
        stmt = select(Feature).where(Feature.key == item["key"])
        res = await master_db.execute(stmt)
        if not res.scalar_one_or_none():
            master_db.add(Feature(key=item["key"], description=item["description"]))
    await master_db.flush()

    # 2. Plans list
    plans_data = [
        {
            "name": "Bronze",
            "display_order": 1,
            "features": ["call_sync", "admin_dashboard", "app_access_main"],
            "pricing": {
                BillingCycle.MONTHLY: 499.00,
                BillingCycle.SIX_MONTH: 2700.00,
                BillingCycle.YEARLY: 4800.00,
            },
        },
        {
            "name": "Silver",
            "display_order": 2,
            "features": [
                "call_sync", "admin_dashboard", "app_access_main",
                "call_recording", "auto_dialer", "app_access_extension",
            ],
            "pricing": {
                BillingCycle.MONTHLY: 999.00,
                BillingCycle.SIX_MONTH: 5400.00,
                BillingCycle.YEARLY: 9600.00,
            },
        },
        {
            "name": "Gold",
            "display_order": 3,
            "features": [
                "call_sync", "admin_dashboard", "app_access_main",
                "call_recording", "auto_dialer", "app_access_extension",
                "sentiment_analysis", "ai_sales_insights",
            ],
            "pricing": {
                BillingCycle.MONTHLY: 1499.00,
                BillingCycle.SIX_MONTH: 8100.00,
                BillingCycle.YEARLY: 14400.00,
            },
        },
    ]

    for plan_info in plans_data:
        stmt = select(Plan).where(Plan.name == plan_info["name"])
        res = await master_db.execute(stmt)
        plan = res.scalar_one_or_none()

        if not plan:
            plan = Plan(name=plan_info["name"], display_order=plan_info["display_order"])
            master_db.add(plan)
            await master_db.flush()

        # Seed plan features
        for f_key in plan_info["features"]:
            stmt_pf = select(PlanFeature).where(
                PlanFeature.plan_id == plan.id, PlanFeature.feature_key == f_key
            )
            res_pf = await master_db.execute(stmt_pf)
            if not res_pf.scalar_one_or_none():
                master_db.add(PlanFeature(plan_id=plan.id, feature_key=f_key))

        # Seed plan pricing
        for cycle, price in plan_info["pricing"].items():
            stmt_pr = select(PlanPricing).where(
                PlanPricing.plan_id == plan.id, PlanPricing.billing_cycle == cycle
            )
            res_pr = await master_db.execute(stmt_pr)
            if not res_pr.scalar_one_or_none():
                master_db.add(PlanPricing(plan_id=plan.id, billing_cycle=cycle, price_per_seat=price))

    await master_db.commit()


# ==========================================
# SERVICE FUNCTIONS
# ==========================================

ICON_LIBRARY: List[Dict[str, str]] = [
    {"key": "phone", "label": "Phone / Calling", "category": "communication"},
    {"key": "chart-bar", "label": "Analytics & Performance", "category": "analytics"},
    {"key": "message-circle", "label": "Messaging / Chat", "category": "communication"},
    {"key": "mic", "label": "Voice & Audio", "category": "media"},
    {"key": "grid", "label": "Modules & Tools", "category": "general"},
    {"key": "layers", "label": "Platform Stack", "category": "general"},
    {"key": "waveform", "label": "Dialer Waveform", "category": "media"},
    {"key": "zap", "label": "Power & Automation", "category": "productivity"},
    {"key": "shield", "label": "Security & Compliance", "category": "security"},
    {"key": "settings", "label": "Custom Management", "category": "system"},
]

MAX_ICON_SIZE_BYTES = 2 * 1024 * 1024  # 2MB
ALLOWED_ICON_EXTENSIONS = {".png", ".jpg", ".jpeg", ".svg", ".webp"}


def get_icon_library() -> List[Dict[str, str]]:
    """Returns the list of available built-in library icons."""
    return ICON_LIBRARY


async def upload_plan_icon(file: UploadFile) -> Tuple[str, str, bool]:
    """
    Validates icon image file format and size (max 2MB), then uploads to Blob Storage.
    Returns: (icon_url, filename, is_cloud)
    """
    if not file or not file.filename:
        raise ValidationError("No file uploaded or filename is missing")

    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_ICON_EXTENSIONS:
        raise ValidationError(
            f"Invalid file format '{ext}'. Allowed formats: PNG, SVG, JPG, WebP"
        )

    content = await file.read()
    if len(content) > MAX_ICON_SIZE_BYTES:
        raise ValidationError(
            f"File size exceeds maximum allowed limit of 2MB (got {len(content) / (1024*1024):.2f}MB)"
        )

    content_type = file.content_type or "image/png"
    clean_filename = f"{uuid.uuid4().hex[:8]}_{file.filename.replace(' ', '_')}"

    icon_url, is_cloud = await storage_service.upload_file(
        filename=clean_filename,
        content=content,
        content_type=content_type,
        folder="plan-icons",
    )

    return icon_url, file.filename, is_cloud


def _format_plan_dict(plan: Plan) -> Dict[str, Any]:
    pricing_matrix = {}
    monthly_price = None
    yearly_price = None
    six_month_price = None

    for pt in (plan.pricing_tiers or []):
        cycle = pt.billing_cycle.value if hasattr(pt.billing_cycle, 'value') else str(pt.billing_cycle)
        price_val = float(pt.price_per_seat)
        pricing_matrix[cycle] = price_val
        if cycle in (BillingCycle.MONTHLY.value, "monthly"):
            monthly_price = price_val
        elif cycle in (BillingCycle.YEARLY.value, "yearly"):
            yearly_price = price_val
        elif cycle in (BillingCycle.SIX_MONTH.value, "six_month"):
            six_month_price = price_val

    yearly_savings_percent = None
    if monthly_price and yearly_price and monthly_price > 0:
        annual_at_monthly = monthly_price * 12
        if annual_at_monthly > yearly_price:
            yearly_savings_percent = round((1.0 - (yearly_price / annual_at_monthly)) * 100)

    feature_keys = []
    feature_details = []
    for pf in (plan.plan_features or []):
        feature_keys.append(pf.feature_key)
        desc = pf.feature.description if pf.feature and pf.feature.description else pf.feature_key.replace("_", " ").title()
        feature_details.append({
            "key": pf.feature_key,
            "description": desc,
        })

    status_str = plan.status.value if hasattr(plan.status, "value") else (str(plan.status) if plan.status else "published")

    gst_rate_dict = None
    if getattr(plan, "gst_rate", None):
        gst_rate_dict = {
            "id": plan.gst_rate.id,
            "title": plan.gst_rate.title,
            "gst_treatment": plan.gst_rate.gst_treatment,
            "company": plan.gst_rate.company,
            "value": float(plan.gst_rate.value),
            "is_enabled": plan.gst_rate.is_enabled,
        }

    return {
        "id": plan.id,
        "name": plan.name,
        "tag": getattr(plan, "tag", None),
        "short_description": getattr(plan, "short_description", None),
        "icon": getattr(plan, "icon", None),
        "status": status_str,
        "display_order": plan.display_order,
        "currency": getattr(plan, "currency", "INR") or "INR",
        "gst_rate_id": getattr(plan, "gst_rate_id", None),
        "gst_rate": gst_rate_dict,
        "monthly_price": monthly_price,
        "yearly_price": yearly_price,
        "yearly_savings_percent": yearly_savings_percent,
        "features": feature_keys,
        "feature_details": feature_details,
        "pricing": pricing_matrix,
        "created_at": plan.created_at,
        "updated_at": getattr(plan, "updated_at", None),
    }


async def list_published_plans(master_db: AsyncSession) -> List[Dict[str, Any]]:
    """
    Returns only published subscription plans for public site (leadlens.in) and admin portal.
    """
    stmt = (
        select(Plan)
        .options(
            joinedload(Plan.plan_features).joinedload(PlanFeature.feature),
            joinedload(Plan.pricing_tiers),
            joinedload(Plan.gst_rate),
        )
        .where(Plan.status == PlanStatus.PUBLISHED)
        .order_by(Plan.display_order.asc(), Plan.id.asc())
    )
    res = await master_db.execute(stmt)
    plans = list(res.unique().scalars().all())
    return [_format_plan_dict(p) for p in plans]


async def list_plans(master_db: AsyncSession) -> List[Dict[str, Any]]:
    """
    Backward-compatible method returning published subscription plans.
    """
    return await list_published_plans(master_db)


async def list_owner_plans(
    master_db: AsyncSession,
    status_filter: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """
    Returns all subscription plans for the Owner Portal with optional status filtering.
    """
    stmt = (
        select(Plan)
        .options(
            joinedload(Plan.plan_features).joinedload(PlanFeature.feature),
            joinedload(Plan.pricing_tiers),
            joinedload(Plan.gst_rate),
        )
        .order_by(Plan.display_order.asc(), Plan.id.asc())
    )

    if status_filter and status_filter.lower() != "all":
        try:
            status_enum = PlanStatus(status_filter.lower())
            stmt = stmt.where(Plan.status == status_enum)
        except ValueError:
            pass

    res = await master_db.execute(stmt)
    plans = list(res.unique().scalars().all())
    return [_format_plan_dict(p) for p in plans]


async def get_plan_by_id(master_db: AsyncSession, plan_id: int) -> Dict[str, Any]:
    """
    Fetches details of a single plan by its ID.
    """
    stmt = (
        select(Plan)
        .options(
            joinedload(Plan.plan_features).joinedload(PlanFeature.feature),
            joinedload(Plan.pricing_tiers),
            joinedload(Plan.gst_rate),
        )
        .where(Plan.id == plan_id)
    )
    res = await master_db.execute(stmt)
    plan = res.unique().scalar_one_or_none()
    if not plan:
        raise NotFoundError(f"Plan with id {plan_id} does not exist")
    return _format_plan_dict(plan)


async def create_plan(master_db: AsyncSession, data: PlanCreateRequest) -> Dict[str, Any]:
    """
    Creates a new plan with associated features and pricing tiers.
    """
    name_clean = data.name.strip()
    stmt_check = select(Plan).where(func.lower(Plan.name) == name_clean.lower())
    res_check = await master_db.execute(stmt_check)
    if res_check.scalar_one_or_none():
        raise ConflictError(f"A plan with name '{name_clean}' already exists")

    selected_gst_id = data.gst_rate_id
    selected_gst_obj = None
    if selected_gst_id is not None:
        stmt_g = select(GSTRate).where(GSTRate.id == selected_gst_id)
        selected_gst_obj = (await master_db.execute(stmt_g)).scalar_one_or_none()
        if not selected_gst_obj:
            raise NotFoundError(f"GST Rate ID {selected_gst_id} not found")
    else:
        # Default to GST 18%
        await seed_fixed_gst_rates(master_db)
        stmt_default = select(GSTRate).where(GSTRate.title == "GST 18%")
        selected_gst_obj = (await master_db.execute(stmt_default)).scalar_one_or_none()
        if selected_gst_obj:
            selected_gst_id = selected_gst_obj.id

    plan = Plan(
        name=name_clean,
        tag=data.tag.strip() if data.tag else None,
        short_description=data.short_description.strip() if data.short_description else None,
        icon=data.icon.strip() if data.icon else None,
        status=data.status,
        display_order=data.display_order,
        currency=data.currency.strip().upper() if data.currency else "INR",
        gst_rate_id=selected_gst_id,
        created_at=now_ist(),
        updated_at=now_ist(),
    )
    if selected_gst_obj:
        plan.gst_rate = selected_gst_obj

    master_db.add(plan)
    await master_db.flush()

    # Pricing
    if data.monthly_price is not None:
        master_db.add(PlanPricing(plan_id=plan.id, billing_cycle=BillingCycle.MONTHLY, price_per_seat=data.monthly_price))
    if data.yearly_price is not None:
        master_db.add(PlanPricing(plan_id=plan.id, billing_cycle=BillingCycle.YEARLY, price_per_seat=data.yearly_price))
    if data.six_month_price is not None:
        master_db.add(PlanPricing(plan_id=plan.id, billing_cycle=BillingCycle.SIX_MONTH, price_per_seat=data.six_month_price))

    # Features
    for f_key in data.features:
        f_clean = f_key.strip().lower()
        if not f_clean:
            continue
        stmt_f = select(Feature).where(Feature.key == f_clean)
        res_f = await master_db.execute(stmt_f)
        if not res_f.scalar_one_or_none():
            master_db.add(Feature(key=f_clean, description=f_clean.replace("_", " ").title()))
            await master_db.flush()
        master_db.add(PlanFeature(plan_id=plan.id, feature_key=f_clean))

    await master_db.commit()
    return await get_plan_by_id(master_db, plan.id)


async def update_plan(master_db: AsyncSession, plan_id: int, data: PlanUpdateRequest) -> Dict[str, Any]:
    """
    Updates an existing plan's attributes, pricing tiers, and module inclusions.
    """
    stmt = (
        select(Plan)
        .options(
            joinedload(Plan.plan_features),
            joinedload(Plan.pricing_tiers),
            joinedload(Plan.gst_rate),
        )
        .where(Plan.id == plan_id)
    )
    res = await master_db.execute(stmt)
    plan = res.unique().scalar_one_or_none()
    if not plan:
        raise NotFoundError(f"Plan with id {plan_id} does not exist")

    if data.name is not None:
        name_clean = data.name.strip()
        if name_clean.lower() != plan.name.lower():
            stmt_check = select(Plan).where(func.lower(Plan.name) == name_clean.lower())
            res_check = await master_db.execute(stmt_check)
            if res_check.scalar_one_or_none():
                raise ConflictError(f"A plan with name '{name_clean}' already exists")
            plan.name = name_clean

    if data.tag is not None:
        plan.tag = data.tag.strip() if data.tag else None
    if data.short_description is not None:
        plan.short_description = data.short_description.strip() if data.short_description else None
    if data.icon is not None:
        plan.icon = data.icon.strip() if data.icon else None
    if data.status is not None:
        plan.status = data.status
    if data.display_order is not None:
        plan.display_order = data.display_order
    if data.currency is not None:
        plan.currency = data.currency.strip().upper() if data.currency else "INR"
    if data.gst_rate_id is not None:
        stmt_g = select(GSTRate).where(GSTRate.id == data.gst_rate_id)
        gst_obj = (await master_db.execute(stmt_g)).scalar_one_or_none()
        if not gst_obj:
            raise NotFoundError(f"GST Rate ID {data.gst_rate_id} not found")
        plan.gst_rate_id = data.gst_rate_id
        plan.gst_rate = gst_obj

    plan.updated_at = now_ist()

    # Update pricing if provided
    pricing_map = {
        BillingCycle.MONTHLY: data.monthly_price,
        BillingCycle.YEARLY: data.yearly_price,
        BillingCycle.SIX_MONTH: data.six_month_price,
    }
    for cycle, price in pricing_map.items():
        if price is not None:
            stmt_pt = select(PlanPricing).where(PlanPricing.plan_id == plan.id, PlanPricing.billing_cycle == cycle)
            res_pt = await master_db.execute(stmt_pt)
            existing_pt = res_pt.scalar_one_or_none()
            if existing_pt:
                existing_pt.price_per_seat = price
            else:
                master_db.add(PlanPricing(plan_id=plan.id, billing_cycle=cycle, price_per_seat=price))

    # Update features if provided
    if data.features is not None:
        from sqlalchemy import delete
        await master_db.execute(delete(PlanFeature).where(PlanFeature.plan_id == plan.id))
        for f_key in data.features:
            f_clean = f_key.strip().lower()
            if not f_clean:
                continue
            stmt_f = select(Feature).where(Feature.key == f_clean)
            res_f = await master_db.execute(stmt_f)
            if not res_f.scalar_one_or_none():
                master_db.add(Feature(key=f_clean, description=f_clean.replace("_", " ").title()))
                await master_db.flush()
            master_db.add(PlanFeature(plan_id=plan.id, feature_key=f_clean))

    await master_db.commit()
    return await get_plan_by_id(master_db, plan.id)


async def delete_plan(master_db: AsyncSession, plan_id: int, hard_delete: bool = False) -> Dict[str, str]:
    """
    Archives (soft delete) or hard-deletes a plan.
    """
    stmt = select(Plan).where(Plan.id == plan_id)
    res = await master_db.execute(stmt)
    plan = res.scalar_one_or_none()
    if not plan:
        raise NotFoundError(f"Plan with id {plan_id} does not exist")

    plan_name = plan.name
    if hard_delete:
        await master_db.delete(plan)
        await master_db.commit()
        return {"message": f"Plan '{plan_name}' has been permanently deleted"}
    else:
        plan.status = PlanStatus.ARCHIVED
        plan.updated_at = now_ist()
        await master_db.commit()
        return {"message": f"Plan '{plan_name}' has been archived"}


async def list_all_features(master_db: AsyncSession) -> List[Dict[str, str]]:
    """
    Returns all available system features/modules for the plan builder.
    """
    stmt = select(Feature).order_by(Feature.key.asc())
    res = await master_db.execute(stmt)
    features = list(res.scalars().all())
    return [{"key": f.key, "description": f.description} for f in features]


async def list_teams(tenant_db: AsyncSession) -> List[Dict[str, Any]]:
    """
    Finds every user who has at least one direct subordinate (a team leader).
    Returns list of leaders with team_size equal to leader + full reporting subtree.
    """
    # Find all distinct user IDs referenced in reports_to_user_id
    stmt = select(User.reports_to_user_id).where(
        User.reports_to_user_id.isnot(None)
    ).distinct()
    res = await tenant_db.execute(stmt)
    leader_ids = [row[0] for row in res.fetchall()]

    if not leader_ids:
        return []

    # Fetch leader user details
    stmt_leaders = select(User).where(User.id.in_(leader_ids)).order_by(User.id.asc())
    res_leaders = await tenant_db.execute(stmt_leaders)
    leaders = list(res_leaders.scalars().all())

    teams = []
    for leader in leaders:
        subtree_ids = await get_subtree_user_ids(tenant_db, leader.id)
        teams.append({
            "leader_id": leader.id,
            "leader_name": leader.full_name,
            "team_size": len(subtree_ids),
        })

    return teams


async def get_team_members(tenant_db: AsyncSession, leader_id: int) -> List[User]:
    """
    Returns full user records for everyone in a leader's reporting subtree (including the leader).
    """
    # Verify leader exists
    stmt_leader = select(User).where(User.id == leader_id)
    res_leader = await tenant_db.execute(stmt_leader)
    leader = res_leader.scalar_one_or_none()
    if not leader:
        raise NotFoundError(f"Leader User ID {leader_id} not found")

    subtree_ids = await get_subtree_user_ids(tenant_db, leader_id)
    stmt_users = select(User).options(joinedload(User.designation)).where(
        User.id.in_(subtree_ids)
    ).order_by(User.id.asc())

    res_users = await tenant_db.execute(stmt_users)
    return list(res_users.unique().scalars().all())


async def assign_plan_to_team(
    tenant_db: AsyncSession,
    master_db: AsyncSession,
    leader_id: int,
    plan_id: int,
    included_user_ids: List[int],
    acting_user: User,
) -> None:
    """
    Assigns a plan_id to a selected subset of team members in a leader's reporting subtree.

    a. Validates 'manage_users' permission on acting_user.
    b. Validates plan_id exists in Master DB plans table.
    c. Validates every ID in included_user_ids is within leader's reporting subtree.
    d. Updates plan_id ONLY for included_user_ids. Unchecked subtree members are left completely untouched.
    """
    # a. Permission check
    scope = await check_permission(tenant_db, acting_user, "manage_users")
    if scope is None:
        raise ForbiddenError("You do not have permission to manage user plans ('manage_users')")

    # b. Validate plan_id exists in master DB
    stmt_plan = select(Plan).where(Plan.id == plan_id)
    res_plan = await master_db.execute(stmt_plan)
    if not res_plan.scalar_one_or_none():
        raise NotFoundError(f"Plan ID {plan_id} not found in master database")

    # Verify leader exists
    stmt_leader = select(User).where(User.id == leader_id)
    res_leader = await tenant_db.execute(stmt_leader)
    if not res_leader.scalar_one_or_none():
        raise NotFoundError(f"Leader User ID {leader_id} not found")

    # c. Subtree boundary validation
    subtree_ids = set(await get_subtree_user_ids(tenant_db, leader_id))
    for uid in included_user_ids:
        if uid not in subtree_ids:
            raise ValidationError(f"User ID {uid} is not within leader ID {leader_id}'s reporting subtree")

    # Verification status & seat quota check
    from app.modules.directory.models import UserDirectory
    stmt_dir = select(UserDirectory).where(func.lower(UserDirectory.email) == acting_user.email.lower())
    dir_rec = (await master_db.execute(stmt_dir)).scalar_one_or_none()
    if dir_rec:
        stmt_org = select(Organization).where(Organization.id == dir_rec.organization_id)
        org = (await master_db.execute(stmt_org)).scalar_one_or_none()
        if org and (org.plan_assignment_locked or not org.is_verified or str(org.verification_status).lower() != "verified"):
            if str(org.verification_status).lower() == "rejected":
                rej_detail = f": {org.rejection_reason}" if org.rejection_reason else "."
                raise ForbiddenError(
                    f"Organization verification was declined{rej_detail} Plan assignment is disabled.",
                    code="ORGANIZATION_VERIFICATION_REJECTED",
                )
            raise ForbiddenError(
                "Organization verification is pending approval by the LeadLens team. Adding designations, onboarding employees, and assigning plans are locked until verification is complete.",
                code="ORGANIZATION_NOT_VERIFIED",
            )
        stmt_any_quotas = select(func.count(OrganizationPlanQuota.id)).where(
            OrganizationPlanQuota.organization_id == dir_rec.organization_id
        )
        total_quotas_count = (await master_db.execute(stmt_any_quotas)).scalar() or 0

        if total_quotas_count > 0:
            stmt_q = select(OrganizationPlanQuota).where(
                OrganizationPlanQuota.organization_id == dir_rec.organization_id,
                OrganizationPlanQuota.plan_id == plan_id,
            )
            quota = (await master_db.execute(stmt_q)).scalar_one_or_none()
            if not quota or quota.allocated_seats <= 0:
                raise ValidationError(
                    f"Your organization has not purchased plan ID {plan_id}. You can only assign plans that have been purchased in your subscription.",
                    code="PLAN_NOT_PURCHASED",
                )
            stmt_count = select(func.count(User.id)).where(
                User.plan_id == plan_id,
                User.status != TenantUserStatus.DISABLED,
                User.id.not_in(included_user_ids),
            )
            already_assigned = (await tenant_db.execute(stmt_count)).scalar() or 0
            if already_assigned + len(included_user_ids) > quota.allocated_seats:
                raise ValidationError(
                    f"Plan quota exceeded for plan ID {plan_id}. Allocated seats: {quota.allocated_seats}, currently used: {already_assigned}, attempting to assign: {len(included_user_ids)}.",
                    code="QUOTA_EXCEEDED",
                )

    # d. Update plan_id ONLY for included users
    if included_user_ids:
        stmt_update = update(User).where(User.id.in_(included_user_ids)).values(plan_id=plan_id)
        await tenant_db.execute(stmt_update)
        await tenant_db.flush()


async def list_all_users_with_plans(tenant_db: AsyncSession) -> List[Dict[str, Any]]:
    """
    Returns every active user with id, full_name, designation title, and current plan_id (or null if unset).
    """
    stmt = select(User).options(joinedload(User.designation)).where(
        User.status == TenantUserStatus.ACTIVE
    ).order_by(User.id.asc())

    res = await tenant_db.execute(stmt)
    users = list(res.unique().scalars().all())

    result = []
    for u in users:
        desig_title = u.designation.title if u.designation else None
        result.append({
            "id": u.id,
            "full_name": u.full_name,
            "designation_title": desig_title,
            "plan_id": u.plan_id,
        })
    return result


async def set_user_plan(
    tenant_db: AsyncSession,
    master_db: AsyncSession,
    user_id: int,
    plan_id: Optional[int],
    acting_user: User,
) -> None:
    """
    Sets or clears (plan_id=None) a single employee's plan assignment.

    a. Validates 'update_user_details' or 'manage_users' permission & scope on acting_user.
    b. If plan_id is not None, validates existence in Master DB.
    c. Updates targeted user's plan_id.
    """
    # a. Permission check (broadest of update_user_details / manage_users)
    ranks = {"all": 3, "team": 2, "own": 1}
    scopes = [
        await check_permission(tenant_db, acting_user, "update_user_details"),
        await check_permission(tenant_db, acting_user, "manage_users"),
    ]
    scope = max(scopes, key=lambda s: ranks.get(s or "", 0))
    if scope is None:
        raise ForbiddenError("You do not have permission to update user plans ('update_user_details' or 'manage_users')")

    # b. Validate plan_id if provided
    if plan_id is not None:
        stmt_plan = select(Plan).where(Plan.id == plan_id)
        res_plan = await master_db.execute(stmt_plan)
        if not res_plan.scalar_one_or_none():
            raise NotFoundError(f"Plan ID {plan_id} not found in master database")

    # c. Fetch target user & enforce scope boundary
    stmt_user = select(User).where(User.id == user_id)
    res_user = await tenant_db.execute(stmt_user)
    target_user = res_user.scalar_one_or_none()
    if not target_user:
        raise NotFoundError(f"User ID {user_id} not found in tenant database")

    if scope == "team":
        subtree_ids = await get_subtree_user_ids(tenant_db, acting_user.id)
        if user_id not in subtree_ids and user_id != acting_user.id:
            raise ForbiddenError("Cannot modify plan for user outside your reporting subtree")
    elif scope == "own" and user_id != acting_user.id:
        raise ForbiddenError("You can only modify your own plan")

    # Verification status & seat quota check
    if plan_id is not None:
        from app.modules.directory.models import UserDirectory
        stmt_dir = select(UserDirectory).where(func.lower(UserDirectory.email) == acting_user.email.lower())
        dir_rec = (await master_db.execute(stmt_dir)).scalar_one_or_none()
        if dir_rec:
            stmt_org = select(Organization).where(Organization.id == dir_rec.organization_id)
            org = (await master_db.execute(stmt_org)).scalar_one_or_none()
            if org and (org.plan_assignment_locked or not org.is_verified or str(org.verification_status).lower() != "verified"):
                if str(org.verification_status).lower() == "rejected":
                    rej_detail = f": {org.rejection_reason}" if org.rejection_reason else "."
                    raise ForbiddenError(
                        f"Organization verification was declined{rej_detail} Plan assignment is disabled.",
                        code="ORGANIZATION_VERIFICATION_REJECTED",
                    )
                raise ForbiddenError(
                    "Organization verification is pending approval by the LeadLens team. Adding designations, onboarding employees, and assigning plans are locked until verification is complete.",
                    code="ORGANIZATION_NOT_VERIFIED",
                )
            stmt_any_quotas = select(func.count(OrganizationPlanQuota.id)).where(
                OrganizationPlanQuota.organization_id == dir_rec.organization_id
            )
            total_quotas_count = (await master_db.execute(stmt_any_quotas)).scalar() or 0

            if total_quotas_count > 0:
                stmt_q = select(OrganizationPlanQuota).where(
                    OrganizationPlanQuota.organization_id == dir_rec.organization_id,
                    OrganizationPlanQuota.plan_id == plan_id,
                )
                quota = (await master_db.execute(stmt_q)).scalar_one_or_none()
                if not quota or quota.allocated_seats <= 0:
                    raise UnprocessableEntityError(
                        f"Your organization has not purchased plan ID {plan_id}. You can only assign plans that have been purchased in your subscription.",
                        code="PLAN_NOT_PURCHASED",
                    )
                stmt_count = select(func.count(User.id)).where(
                    User.plan_id == plan_id,
                    User.status != TenantUserStatus.DISABLED,
                    User.id != user_id,
                )
                already_assigned = (await tenant_db.execute(stmt_count)).scalar() or 0
                if already_assigned + 1 > quota.allocated_seats:
                    raise UnprocessableEntityError(
                        f"Plan quota exceeded for plan ID {plan_id}. Allocated seats: {quota.allocated_seats}, currently used: {already_assigned}, attempting to assign 1 more seat.",
                        code="QUOTA_EXCEEDED",
                    )

    target_user.plan_id = plan_id
    await tenant_db.flush()


async def get_organization_plan_quotas_overview(
    tenant_db: AsyncSession,
    master_db: AsyncSession,
    org_id: int,
) -> PlanQuotasOverviewResponse:
    """
    Returns active purchased plans and seat quota metrics for the Plan Assignment screen.
    Computes assigned vs remaining seats using indexed count on tenant DB users table.
    """
    stmt_org = select(Organization).where(Organization.id == org_id)
    org = (await master_db.execute(stmt_org)).scalar_one_or_none()

    stmt_q = select(OrganizationPlanQuota).where(OrganizationPlanQuota.organization_id == org_id).order_by(OrganizationPlanQuota.plan_id.asc())
    quotas = list((await master_db.execute(stmt_q)).scalars().all())

    if not quotas:
        return PlanQuotasOverviewResponse(
            total_active_plans=0,
            total_allocated_seats=0,
            total_assigned_seats=0,
            total_available_seats=0,
            active_plans=[],
        )

    plan_ids = [q.plan_id for q in quotas]

    # Fetch plan details and features from Master DB
    from app.modules.payment_flow.models import PlanFeature, Feature
    stmt_plans = (
        select(Plan)
        .options(joinedload(Plan.plan_features).joinedload(PlanFeature.feature))
        .where(Plan.id.in_(plan_ids))
    )
    res_plans = await master_db.execute(stmt_plans)
    plans_map = {p.id: p for p in res_plans.unique().scalars().all()}

    # Fetch subscription details from Master DB
    stmt_sub = select(Subscription).where(Subscription.organization_id == org_id)
    sub = (await master_db.execute(stmt_sub)).scalar_one_or_none()

    cycle_str = "Annual"
    if org and org.billing_cycle:
        cycle_str = "Annual" if "year" in str(org.billing_cycle).lower() else "Monthly"
    elif sub and sub.billing_cycle:
        cycle_str = "Annual" if "year" in str(sub.billing_cycle).lower() else "Monthly"

    activated_on = sub.period_start if sub else (org.created_at if org else None)
    next_renewal = sub.period_end if sub else None

    # Count assigned seats per plan in Tenant DB using indexed count
    stmt_counts = (
        select(User.plan_id, func.count(User.id))
        .where(
            User.status != TenantUserStatus.DISABLED,
            User.plan_id.is_not(None),
        )
        .group_by(User.plan_id)
    )
    counts_res = await tenant_db.execute(stmt_counts)
    assigned_counts: Dict[int, int] = {row[0]: row[1] for row in counts_res.all()}

    active_plans: List[PlanQuotaOverviewItem] = []
    total_allocated = 0
    total_assigned = 0
    total_available = 0

    for q in quotas:
        plan_obj = plans_map.get(q.plan_id)
        p_name = plan_obj.name if plan_obj else f"Plan {q.plan_id}"
        p_tag = plan_obj.tag or "Active"
        p_icon = plan_obj.icon or "box"
        p_desc = plan_obj.short_description or (f"{p_name} subscription")

        feature_descriptions = []
        if plan_obj and plan_obj.plan_features:
            for pf in plan_obj.plan_features:
                if pf.feature and pf.feature.description:
                    feature_descriptions.append(pf.feature.description)
                elif pf.feature_key:
                    feature_descriptions.append(pf.feature_key.replace("_", " ").title())

        prod_cycle = cycle_str
        if plan_obj and plan_obj.name and "whatsapp" in plan_obj.name.lower():
            prod_cycle = "Annual" if "year" in cycle_str.lower() else "Monthly"

        assigned_seats = assigned_counts.get(q.plan_id, 0)
        available_seats = max(0, q.allocated_seats - assigned_seats)

        total_allocated += q.allocated_seats
        total_assigned += assigned_seats
        total_available += available_seats

        active_plans.append(
            PlanQuotaOverviewItem(
                plan_id=q.plan_id,
                name=p_name,
                tag=p_tag,
                icon=p_icon,
                description=p_desc,
                status="Active",
                billing_cycle=prod_cycle,
                plan_activated_on=activated_on,
                next_renewal_on=next_renewal,
                total_seats=q.allocated_seats,
                assigned_seats=assigned_seats,
                available_seats=available_seats,
                features=feature_descriptions,
                auto_renewal=True,
            )
        )

    return PlanQuotasOverviewResponse(
        total_active_plans=len(active_plans),
        total_plans=len(active_plans),
        total_allocated_seats=total_allocated,
        total_assigned_seats=total_assigned,
        total_available_seats=total_available,
        active_plans=active_plans,
        plans=active_plans,
    )


async def get_paginated_user_plan_assignments(
    tenant_db: AsyncSession,
    master_db: AsyncSession,
    page: int = 1,
    page_size: int = 10,
    search: Optional[str] = None,
    role: Optional[str] = None,
    plan_id: Optional[int] = None,
) -> UserPlanAssignmentPaginatedResponse:
    """
    Returns paginated employees with their current plan assignments, search, and filtering.
    """
    import math
    from app.modules.hierarchy.models import Designation

    stmt = select(User).options(joinedload(User.designation)).where(User.status != TenantUserStatus.DISABLED)
    count_stmt = select(func.count(User.id)).where(User.status != TenantUserStatus.DISABLED)

    if search:
        search_clean = f"%{search.strip().lower()}%"
        filter_search = func.lower(User.full_name).ilike(search_clean) | func.lower(User.email).ilike(search_clean)
        stmt = stmt.where(filter_search)
        count_stmt = count_stmt.where(filter_search)

    if role:
        role_clean = f"%{role.strip().lower()}%"
        stmt = stmt.outerjoin(User.designation).where(
            func.lower(User.role).ilike(role_clean) | func.lower(Designation.title).ilike(role_clean)
        )
        count_stmt = count_stmt.outerjoin(User.designation).where(
            func.lower(User.role).ilike(role_clean) | func.lower(Designation.title).ilike(role_clean)
        )

    if plan_id is not None:
        if plan_id == 0:
            stmt = stmt.where(User.plan_id.is_(None))
            count_stmt = count_stmt.where(User.plan_id.is_(None))
        else:
            stmt = stmt.where(User.plan_id == plan_id)
            count_stmt = count_stmt.where(User.plan_id == plan_id)

    total = (await tenant_db.execute(count_stmt)).scalar() or 0
    total_pages = math.ceil(total / page_size) if total > 0 else 1

    stmt = stmt.order_by(User.id.asc()).offset((page - 1) * page_size).limit(page_size)
    users = list((await tenant_db.execute(stmt)).scalars().all())

    unique_plan_ids = list({u.plan_id for u in users if u.plan_id is not None})
    plans_map: Dict[int, str] = {}
    if unique_plan_ids:
        stmt_p = select(Plan.id, Plan.name).where(Plan.id.in_(unique_plan_ids))
        res_p = await master_db.execute(stmt_p)
        plans_map = {row[0]: row[1] for row in res_p.all()}

    items: List[UserPlanAssignmentItem] = []
    for u in users:
        desig_title = u.designation.title if u.designation else None
        p_name = plans_map.get(u.plan_id) if u.plan_id else None
        assigned_plans = [AssignedPlanTag(plan_id=u.plan_id, name=p_name)] if (u.plan_id and p_name) else []

        items.append(
            UserPlanAssignmentItem(
                id=u.id,
                full_name=u.full_name,
                email=u.email,
                role=u.role.value if hasattr(u.role, 'value') else str(u.role),
                designation_id=u.designation_id,
                designation_title=desig_title,
                plan_id=u.plan_id,
                plan_name=p_name,
                assigned_plans=assigned_plans,
            )
        )

    return UserPlanAssignmentPaginatedResponse(
        items=items,
        users=items,
        total=total,
        total_users=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


async def bulk_assign_plan_to_users(
    tenant_db: AsyncSession,
    master_db: AsyncSession,
    org_id: int,
    user_ids: List[int],
    plan_id: Optional[int],
    acting_user: User,
) -> BulkAssignPlanResponse:
    """
    Assigns or clears (plan_id=None) a plan for multiple selected employees.
    Validates organization verification and enforces purchased seat quota boundaries.
    """
    ranks = {"all": 3, "team": 2, "own": 1}
    scopes = [
        await check_permission(tenant_db, acting_user, "update_user_details"),
        await check_permission(tenant_db, acting_user, "manage_users"),
    ]
    scope = max(scopes, key=lambda s: ranks.get(s or "", 0))
    if scope is None:
        raise ForbiddenError("You do not have permission to assign plans ('update_user_details' or 'manage_users')")

    if scope == "team":
        subtree_ids = await get_subtree_user_ids(tenant_db, acting_user.id)
        invalid_ids = set(user_ids) - set(subtree_ids)
        if invalid_ids:
            raise ForbiddenError(f"Users {list(invalid_ids)} are outside your reporting line subtree.")

    plan_name = None
    total_seats = None
    available_seats = None

    if plan_id is not None:
        stmt_plan = select(Plan).where(Plan.id == plan_id)
        plan_obj = (await master_db.execute(stmt_plan)).scalar_one_or_none()
        if not plan_obj:
            raise NotFoundError(f"Plan ID {plan_id} not found in master database")
        plan_name = plan_obj.name

        stmt_q = select(OrganizationPlanQuota).where(
            OrganizationPlanQuota.organization_id == org_id,
            OrganizationPlanQuota.plan_id == plan_id,
        )
        quota = (await master_db.execute(stmt_q)).scalar_one_or_none()
        if not quota or quota.allocated_seats <= 0:
            raise UnprocessableEntityError(
                f"Your organization has not purchased {plan_name}. You can only assign plans included in your subscription.",
                code="PLAN_NOT_PURCHASED",
            )
        total_seats = quota.allocated_seats

        stmt_already = select(func.count(User.id)).where(
            User.plan_id == plan_id,
            User.status != TenantUserStatus.DISABLED,
            User.id.not_in(user_ids),
        )
        existing_assigned = (await tenant_db.execute(stmt_already)).scalar() or 0
        if existing_assigned + len(user_ids) > quota.allocated_seats:
            raise UnprocessableEntityError(
                f"Plan quota exceeded for {plan_name}. Total allocated seats: {quota.allocated_seats}, currently used: {existing_assigned}, attempting to assign {len(user_ids)} selected users.",
                code="QUOTA_EXCEEDED",
            )

    from sqlalchemy import update
    await tenant_db.execute(
        update(User)
        .where(User.id.in_(user_ids), User.status != TenantUserStatus.DISABLED)
        .values(plan_id=plan_id)
    )
    await tenant_db.commit()

    assigned_count = 0
    if plan_id is not None and total_seats is not None:
        stmt_curr = select(func.count(User.id)).where(
            User.plan_id == plan_id,
            User.status != TenantUserStatus.DISABLED,
        )
        assigned_count = (await tenant_db.execute(stmt_curr)).scalar() or 0
        available_seats = max(0, total_seats - assigned_count)

    action_label = f"assigned to {plan_name}" if plan_id else "cleared"
    return BulkAssignPlanResponse(
        message=f"Plan {action_label} successfully for {len(user_ids)} users.",
        assigned_count=len(user_ids),
        plan_id=plan_id,
        plan_name=plan_name,
        total_seats=total_seats,
        assigned_seats=assigned_count if plan_id else None,
        available_seats=available_seats,
        updated_user_ids=user_ids,
    )


async def get_plan_renewal_preview(
    tenant_db: AsyncSession,
    master_db: AsyncSession,
    org_id: int,
    plan_id: int,
    billing_cycle: Optional[str] = None,
    seats: Optional[int] = None,
) -> PlanRenewalPreviewResponse:
    """
    Computes dynamic preview for the Renew Plan modal:
    - Current plan and active quota
    - Duration choices (Annual, 6 Months, Monthly) with savings badges
    - Projected new expiry date
    - Quota downgrade check (prevents renewing for fewer seats than currently assigned)
    - Live price breakdown (base amount, discount, net amount, total payable)
    """
    stmt_plan = (
        select(Plan)
        .options(joinedload(Plan.pricing_tiers))
        .where(Plan.id == plan_id)
    )
    res_plan = await master_db.execute(stmt_plan)
    plan = res_plan.unique().scalar_one_or_none()
    if not plan:
        raise NotFoundError(f"Plan ID {plan_id} not found in master database")

    stmt_org = select(Organization).where(Organization.id == org_id)
    org = (await master_db.execute(stmt_org)).scalar_one_or_none()
    if not org:
        raise NotFoundError(f"Organization ID {org_id} not found")

    stmt_q = select(OrganizationPlanQuota).where(
        OrganizationPlanQuota.organization_id == org_id,
        OrganizationPlanQuota.plan_id == plan_id,
    )
    quota = (await master_db.execute(stmt_q)).scalar_one_or_none()
    if not quota or quota.allocated_seats <= 0:
        raise UnprocessableEntityError(
            f"Your organization has not purchased {plan.name}. Only active/purchased plans can be renewed.",
            code="PLAN_NOT_PURCHASED",
        )

    current_allocated_seats = quota.allocated_seats

    # Count currently assigned users in Tenant DB
    stmt_assigned = select(func.count(User.id)).where(
        User.plan_id == plan_id,
        User.status != TenantUserStatus.DISABLED,
    )
    assigned_count = (await tenant_db.execute(stmt_assigned)).scalar() or 0

    # Validate requested seats: cannot downgrade below currently assigned user count
    selected_seats = seats if (seats is not None and seats > 0) else current_allocated_seats
    if selected_seats < assigned_count:
        raise UnprocessableEntityError(
            f"You currently have {assigned_count} active users assigned to {plan.name}. You cannot renew for {selected_seats} seats without unassigning users first.",
            code="DOWNGRADE_SEATS_BELOW_ASSIGNED",
        )

    # Subscription & expiry
    stmt_sub = select(Subscription).where(Subscription.organization_id == org_id)
    sub = (await master_db.execute(stmt_sub)).scalar_one_or_none()

    current_expiry = sub.period_end if sub else None

    # Determine selected billing cycle
    cycle_str = "yearly"
    if billing_cycle:
        b_clean = billing_cycle.strip().lower()
        if "year" in b_clean or "annual" in b_clean:
            cycle_str = "yearly"
        elif "six" in b_clean or "quarter" in b_clean or "half" in b_clean:
            cycle_str = "six_month"
        elif "month" in b_clean:
            cycle_str = "monthly"
    elif org.billing_cycle:
        org_c = str(org.billing_cycle.value if hasattr(org.billing_cycle, 'value') else org.billing_cycle).lower()
        if "year" in org_c:
            cycle_str = "yearly"
        elif "six" in org_c:
            cycle_str = "six_month"
        else:
            cycle_str = "monthly"

    # Calculate projected new expiry date
    now = now_ist()
    current_expiry_aware = (
        current_expiry.replace(tzinfo=IST)
        if (current_expiry and current_expiry.tzinfo is None)
        else current_expiry
    )
    anchor = current_expiry_aware if (current_expiry_aware and current_expiry_aware > now) else now

    if cycle_str == "yearly":
        new_expiry = anchor + timedelta(days=365)
    elif cycle_str == "six_month":
        new_expiry = anchor + timedelta(days=180)
    else:
        new_expiry = anchor + timedelta(days=30)

    # Status badge (Active vs Expiring Soon vs Expired)
    status_label = "Active"
    if current_expiry_aware:
        diff_days = (current_expiry_aware - now).days
        if diff_days < 0:
            status_label = "Expired"
        elif diff_days <= 14:
            status_label = "Expiring Soon"

    # Extract pricing tiers
    prices: Dict[str, float] = {}
    for pt in (plan.pricing_tiers or []):
        c_name = pt.billing_cycle.value if hasattr(pt.billing_cycle, 'value') else str(pt.billing_cycle)
        prices[c_name.lower()] = float(pt.price_per_seat)

    monthly_price = prices.get("monthly", 499.0)
    six_month_price = prices.get("six_month", round(monthly_price * 5.0, 2))
    yearly_price = prices.get("yearly", round(monthly_price * 10.0, 2))

    # Calculate savings percentage for Annual
    yearly_savings = 0
    if monthly_price > 0:
        annual_at_monthly = monthly_price * 12
        if annual_at_monthly > yearly_price:
            yearly_savings = round((1.0 - (yearly_price / annual_at_monthly)) * 100)

    durations = [
        RenewalDurationOption(
            billing_cycle="yearly",
            title="Annual",
            price_per_user=yearly_price,
            savings_percent=yearly_savings if yearly_savings > 0 else 17,
            badge=f"Save {yearly_savings if yearly_savings > 0 else 17}%",
            is_selected=(cycle_str == "yearly"),
        ),
        RenewalDurationOption(
            billing_cycle="six_month",
            title="6 Months",
            price_per_user=six_month_price,
            savings_percent=10,
            badge="Save 10%",
            is_selected=(cycle_str == "six_month"),
        ),
        RenewalDurationOption(
            billing_cycle="monthly",
            title="Monthly",
            price_per_user=monthly_price,
            savings_percent=None,
            badge=None,
            is_selected=(cycle_str == "monthly"),
        ),
    ]

    # Selected tier calculations
    if cycle_str == "yearly":
        selected_unit_price = yearly_price
        discount_pct = float(yearly_savings if yearly_savings > 0 else 17)
    elif cycle_str == "six_month":
        selected_unit_price = six_month_price
        discount_pct = 10.0
    else:
        selected_unit_price = monthly_price
        discount_pct = 0.0

    base_subtotal = round(selected_unit_price * selected_seats, 2)
    discount_amount = round(base_subtotal * (discount_pct / 100.0), 2)
    net_taxable_amount = round(base_subtotal - discount_amount, 2)

    # Check GST rate
    stmt_gst = select(GSTRate).where(GSTRate.is_enabled == True).order_by(GSTRate.id.asc())
    gst_rec = (await master_db.execute(stmt_gst)).scalars().first()
    gst_rate = float(gst_rec.value) if gst_rec else 18.0
    tax_amount = round(net_taxable_amount * (gst_rate / 100.0), 2)
    total_payable = round(net_taxable_amount + tax_amount, 2)

    return PlanRenewalPreviewResponse(
        plan_id=plan.id,
        name=plan.name,
        tag=plan.tag or "Active",
        icon=plan.icon or "phone",
        description=plan.short_description or (f"{plan.name} subscription"),
        status=status_label,
        current_seats=current_allocated_seats,
        assigned_seats=assigned_count,
        current_expiry=current_expiry,
        selected_billing_cycle=cycle_str,
        selected_seats=selected_seats,
        new_expiry=new_expiry,
        durations=durations,
        price_per_user=selected_unit_price,
        base_subtotal=base_subtotal,
        discount_percent=discount_pct,
        discount_amount=discount_amount,
        net_taxable_amount=net_taxable_amount,
        tax_rate=gst_rate,
        tax_amount=tax_amount,
        total_payable=total_payable,
    )


async def execute_plan_renewal(
    tenant_db: AsyncSession,
    master_db: AsyncSession,
    org_id: int,
    plan_id: int,
    payload: PlanRenewalRequest,
    acting_user: User,
) -> PlanRenewalResponse:
    """
    Executes plan renewal either by loading it into active Cart (for Checkout flow)
    or by processing direct renewal extension and generating invoice.
    """
    cycle_val = payload.billing_cycle.value if hasattr(payload.billing_cycle, 'value') else str(payload.billing_cycle)
    preview = await get_plan_renewal_preview(
        tenant_db=tenant_db,
        master_db=master_db,
        org_id=org_id,
        plan_id=plan_id,
        billing_cycle=cycle_val,
        seats=payload.seats,
    )

    chosen_seats = preview.selected_seats

    stmt_org = select(Organization).where(Organization.id == org_id)
    org = (await master_db.execute(stmt_org)).scalar_one_or_none()
    if not org:
        raise NotFoundError(f"Organization ID {org_id} not found")

    dest = (payload.destination or "cart").strip().lower()

    if dest == "cart":
        # Load or create persistent Cart with renewal item
        cart_token = payload.cart_token
        user_email = acting_user.email
        if not cart_token and user_email:
            stmt_cart = select(Cart.cart_token).where(Cart.email == user_email).order_by(Cart.updated_at.desc())
            existing_token = (await master_db.execute(stmt_cart)).scalar_one_or_none()
            if existing_token:
                cart_token = existing_token

        cart_req = CartSaveRequest(
            cart_token=cart_token,
            email=user_email,
            billing_cycle=payload.billing_cycle,
            items=[CartItemInput(plan_id=plan_id, quantity=chosen_seats)],
        )
        saved_cart_res = await save_or_update_cart(master_db, cart_req)

        checkout_url = f"/checkout?cart_token={saved_cart_res.cart_token}"
        return PlanRenewalResponse(
            message=f"Renewal for {preview.name} ({chosen_seats} seats) added to cart.",
            plan_id=plan_id,
            plan_name=preview.name,
            billing_cycle=preview.selected_billing_cycle,
            seats=chosen_seats,
            destination="cart",
            cart_token=saved_cart_res.cart_token,
            checkout_url=checkout_url,
            total_amount=saved_cart_res.total_amount,
        )

    else:
        # Direct renewal extension
        stmt_sub = select(Subscription).where(Subscription.organization_id == org_id)
        sub = (await master_db.execute(stmt_sub)).scalar_one_or_none()

        now = now_ist()
        sub_period_end_aware = (
            sub.period_end.replace(tzinfo=IST)
            if (sub and sub.period_end and sub.period_end.tzinfo is None)
            else (sub.period_end if sub else None)
        )
        anchor = sub_period_end_aware if (sub_period_end_aware and sub_period_end_aware > now) else now

        if preview.selected_billing_cycle == "yearly":
            new_period_end = anchor + timedelta(days=365)
        elif preview.selected_billing_cycle == "six_month":
            new_period_end = anchor + timedelta(days=180)
        else:
            new_period_end = anchor + timedelta(days=30)

        if not sub:
            sub = Subscription(
                organization_id=org_id,
                plan_id=plan_id,
                status=SubscriptionStatus.ACTIVE,
                billing_cycle=payload.billing_cycle,
                period_start=now,
                period_end=new_period_end,
            )
            master_db.add(sub)
        else:
            sub.period_end = new_period_end
            sub.status = SubscriptionStatus.ACTIVE
            sub.billing_cycle = payload.billing_cycle
            sub.updated_at = now

        # Update allocated quota seats if modified
        stmt_q = select(OrganizationPlanQuota).where(
            OrganizationPlanQuota.organization_id == org_id,
            OrganizationPlanQuota.plan_id == plan_id,
        )
        quota = (await master_db.execute(stmt_q)).scalar_one_or_none()
        if quota:
            quota.allocated_seats = chosen_seats
            quota.updated_at = now

        await master_db.flush()

        # Record payment & invoice
        invoice_number = f"INV-{now.strftime('%Y%m')}-{random.randint(10000, 99999)}"
        payment = Payment(
            organization_id=org_id,
            subscription_id=sub.id,
            amount=preview.total_payable,
            gateway="renewal",
            status=PaymentStatus.SUCCESS,
            paid_at=now,
            invoice_no=invoice_number,
            created_at=now,
        )
        master_db.add(payment)
        await master_db.commit()

        # Dispatch confirmation email if email service available
        try:
            from app.shared.email.factory import get_email_service
            email_svc = get_email_service()
            contact_email = acting_user.email
            contact_name = acting_user.full_name or org.org_name
            if contact_email:
                await email_svc.send_email(
                    to=contact_email,
                    subject=f"LeadLens - {preview.name} Renewal Confirmation #{invoice_number}",
                    body=(
                        f"Hi {contact_name},\n\n"
                        f"Your renewal for {preview.name} ({chosen_seats} seats, {preview.selected_billing_cycle.title()}) has been completed successfully.\n\n"
                        f"Invoice Number: {invoice_number}\n"
                        f"Total Amount Paid: ₹{preview.total_payable:,.2f}\n"
                        f"New Expiry Date: {new_period_end.strftime('%d %b %Y')}\n\n"
                        f"Thank you for using LeadLens!\nLeadLens Team"
                    ),
                )
        except Exception:
            pass

        return PlanRenewalResponse(
            message=f"Plan {preview.name} renewed successfully until {new_period_end.strftime('%d %b %Y')}.",
            plan_id=plan_id,
            plan_name=preview.name,
            billing_cycle=preview.selected_billing_cycle,
            seats=chosen_seats,
            destination="direct",
            subscription_status=sub.status.value if hasattr(sub.status, 'value') else str(sub.status),
            period_start=sub.period_start,
            period_end=sub.period_end,
            invoice_no=invoice_number,
            total_amount=preview.total_payable,
        )


async def calculate_billing_preview(
    tenant_db: AsyncSession,
    master_db: AsyncSession,
    organization_billing_cycle: BillingCycle | str,
) -> Dict[str, Any]:
    """
    Calculates the billing preview breakdown and grand total for an organization.

    ARCHITECTURAL RATIONALE (Bridge Model Multi-Tenancy):
    ---------------------------------------------------
    This calculation combines data from two separate physical databases:
    1. Tenant Database: Queries active users to group and count assigned seat counts by plan_id.
    2. Master Database: Queries plan_pricing table for price_per_seat matching organization_billing_cycle.

    Because these tables reside in distinct physical databases in our Bridge Model multi-tenant architecture,
    they cannot be joined using a single SQL JOIN query. Aggregation and joining are performed in application logic.
    """
    cycle_val = organization_billing_cycle.value if hasattr(organization_billing_cycle, 'value') else str(organization_billing_cycle)
    try:
        cycle_enum = BillingCycle(cycle_val.lower())
    except Exception:
        cycle_enum = BillingCycle.MONTHLY

    # 1. Query Tenant DB for active user plan_ids
    stmt_users = select(User.plan_id).where(User.status == TenantUserStatus.ACTIVE)
    res_users = await tenant_db.execute(stmt_users)
    all_plan_ids = [row[0] for row in res_users.fetchall()]

    # 2. Group and count in Python
    plan_counts: Dict[int, int] = {}
    unassigned_count = 0

    for pid in all_plan_ids:
        if pid is None:
            unassigned_count += 1
        else:
            plan_counts[pid] = plan_counts.get(pid, 0) + 1

    # 3. Query Master DB for pricing grid & plan metadata
    breakdown = []
    grand_total = 0.0

    if plan_counts:
        stmt_plans = select(Plan).where(Plan.id.in_(plan_counts.keys()))
        res_plans = await master_db.execute(stmt_plans)
        plans_by_id = {p.id: p for p in res_plans.scalars().all()}

        stmt_pricing = select(PlanPricing).where(PlanPricing.plan_id.in_(plan_counts.keys()))
        res_pricing = await master_db.execute(stmt_pricing)
        all_pricing = res_pricing.scalars().all()
        pricing_by_plan_id = {}
        for pr in all_pricing:
            pr_cycle = pr.billing_cycle.value if hasattr(pr.billing_cycle, 'value') else str(pr.billing_cycle)
            if pr_cycle.lower() == cycle_val.lower():
                pricing_by_plan_id[pr.plan_id] = float(pr.price_per_seat)

        for pid, count in plan_counts.items():
            plan_obj = plans_by_id.get(pid)
            plan_name = plan_obj.name if plan_obj else f"Plan #{pid}"
            price_per_seat = pricing_by_plan_id.get(pid, 0.0)
            subtotal = count * price_per_seat
            grand_total += subtotal

            breakdown.append({
                "plan_id": pid,
                "plan_name": plan_name,
                "user_count": count,
                "price_per_seat": price_per_seat,
                "subtotal": subtotal,
            })

    # Sort breakdown by plan_id for consistent ordering
    breakdown.sort(key=lambda x: x["plan_id"])

    return {
        "billing_cycle": cycle_val,
        "breakdown": breakdown,
        "unassigned_user_count": unassigned_count,
        "total": grand_total,
    }


async def activate_subscription(
    master_db: AsyncSession,
    organization_id: int,
    amount: float,
    gateway: str = "mock"
) -> Subscription:
    """
    Activates or renews an organization's subscription and records payment.

    1. Inserts a row into payments: organization_id, subscription_id (look up or create
       the org's current subscription row first if one doesn't exist), amount, gateway,
       status="success", paid_at=now(), invoice_no=generated unique invoice number.
    2. Updates (or creates) the subscriptions row: status="active", period_start=now(),
       period_end = now() + duration based on the organization's billing_cycle
       (30 days for "monthly", 180 for "six_month", 365 for "yearly").
    3. Updates organizations.status = "active".
    """
    # 1. Fetch organization
    stmt_org = select(Organization).where(Organization.id == organization_id)
    res_org = await master_db.execute(stmt_org)
    org = res_org.scalar_one_or_none()
    if not org:
        raise NotFoundError(f"Organization ID {organization_id} not found in master database")

    now = now_ist()

    # 2. Look up or create Subscription
    stmt_sub = select(Subscription).where(Subscription.organization_id == organization_id)
    res_sub = await master_db.execute(stmt_sub)
    sub = res_sub.scalar_one_or_none()

    if not sub:
        sub = Subscription(
            organization_id=organization_id,
            status=SubscriptionStatus.PENDING,
            created_at=now,
            updated_at=now,
        )
        master_db.add(sub)
        await master_db.flush()

    # 3. Insert Payment record
    invoice_no = f"INV-{now.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    payment = Payment(
        organization_id=organization_id,
        subscription_id=sub.id,
        amount=amount,
        gateway=gateway,
        status=PaymentStatus.SUCCESS,
        paid_at=now,
        invoice_no=invoice_no,
        created_at=now,
    )
    master_db.add(payment)

    # 4. Calculate period_end duration based on organizations.billing_cycle
    cycle_val = org.billing_cycle.value if hasattr(org.billing_cycle, 'value') else str(org.billing_cycle or "monthly")
    cycle_str = str(cycle_val).lower()

    if cycle_str == "six_month":
        days = 180
    elif cycle_str == "yearly":
        days = 365
    else:
        days = 30  # Default: monthly

    period_end = now + timedelta(days=days)

    # Update Subscription
    sub.status = SubscriptionStatus.ACTIVE
    sub.period_start = now
    sub.period_end = period_end
    sub.updated_at = now

    # Update Organization status to ACTIVE
    org.status = OrganizationStatus.ACTIVE

    await master_db.commit()
    await master_db.refresh(sub)
    clear_subscription_state_cache(organization_id)
    return sub


_SUBSCRIPTION_STATE_CACHE: Dict[int, Tuple[float, Dict[str, Any]]] = {}
_ORG_FEATURES_CACHE: Dict[int, Tuple[float, List[str]]] = {}
_PLAN_FEATURES_CACHE: Dict[int, Tuple[float, Set[str]]] = {}


def clear_subscription_state_cache(organization_id: Optional[int] = None) -> None:
    if organization_id:
        _SUBSCRIPTION_STATE_CACHE.pop(organization_id, None)
    else:
        _SUBSCRIPTION_STATE_CACHE.clear()


def clear_org_features_cache(organization_id: Optional[int] = None) -> None:
    if organization_id:
        _ORG_FEATURES_CACHE.pop(organization_id, None)
    else:
        _ORG_FEATURES_CACHE.clear()


def clear_plan_features_cache(plan_id: Optional[int] = None) -> None:
    if plan_id:
        _PLAN_FEATURES_CACHE.pop(plan_id, None)
    else:
        _PLAN_FEATURES_CACHE.clear()


async def get_subscription_state(
    master_db: AsyncSession,
    organization_id: int,
) -> Dict[str, Any]:
    """
    Returns effective subscription state for an organization:
    - effective_status: "active" | "expired" | "unpaid"
    - period_start: datetime | None
    - period_end: datetime | None
    - billing_cycle: str
    - in_grace: bool
    - days_left: int | None
    - is_active: bool

    Caches raw fields per organization for 60s and evaluates "now" at read time.
    """
    import time
    from app.core.config import settings

    now = now_ist()
    now_ts = now.timestamp()
    cached_raw = None

    if organization_id in _SUBSCRIPTION_STATE_CACHE:
        timestamp, cached_raw = _SUBSCRIPTION_STATE_CACHE[organization_id]
        if now_ts - timestamp >= 60.0:
            cached_raw = None

    if cached_raw is None:
        stmt_org = select(Organization).where(Organization.id == organization_id)
        res_org = await master_db.execute(stmt_org)
        org = res_org.scalar_one_or_none()
        if not org:
            raise NotFoundError(f"Organization ID {organization_id} not found in master database")

        stmt_sub = select(Subscription).where(Subscription.organization_id == organization_id)
        res_sub = await master_db.execute(stmt_sub)
        sub = res_sub.scalar_one_or_none()

        stmt_pay = select(func.count(Payment.id)).where(
            Payment.organization_id == organization_id,
            Payment.status == PaymentStatus.SUCCESS,
        )
        res_pay = await master_db.execute(stmt_pay)
        payment_count = res_pay.scalar() or 0
        payment_exists = payment_count > 0 or (sub is not None and sub.period_end is not None)

        cycle_val = org.billing_cycle.value if hasattr(org.billing_cycle, 'value') else str(org.billing_cycle or "monthly")

        cached_raw = {
            "org_status": org.status.value if hasattr(org.status, 'value') else str(org.status),
            "is_verified": bool(org.is_verified or str(org.verification_status).lower() == "verified"),
            "sub_status": sub.status.value if sub and hasattr(sub.status, 'value') else (str(sub.status) if sub else None),
            "period_start": sub.period_start if sub else None,
            "period_end": sub.period_end if sub else None,
            "billing_cycle": str(cycle_val).lower(),
            "payment_exists": payment_exists,
        }
        _SUBSCRIPTION_STATE_CACHE[organization_id] = (now_ts, cached_raw)

    # Evaluate "now" at read time against cached raw fields
    org_status_str = cached_raw["org_status"]
    period_start = cached_raw["period_start"]
    period_end = cached_raw["period_end"]
    billing_cycle = cached_raw["billing_cycle"]
    payment_exists = cached_raw["payment_exists"]
    is_verified = cached_raw.get("is_verified", False)

    is_suspended = (org_status_str.lower() == "suspended")
    is_org_active = (not is_suspended) and (org_status_str.lower() == "active" or is_verified)

    if period_end is not None and period_end.tzinfo is None:
        period_end = period_end.replace(tzinfo=IST)
    if period_start is not None and period_start.tzinfo is None:
        period_start = period_start.replace(tzinfo=IST)

    grace_days = settings.SUBSCRIPTION_GRACE_DAYS

    if not payment_exists or period_end is None:
        effective_status = "unpaid"
        in_grace = False
        days_left = None
        is_active = False
    elif not is_org_active:
        effective_status = "expired" if is_suspended else ("unpaid" if org_status_str.lower() == "setup" else "expired")
        in_grace = False
        days_left = 0
        is_active = False
    else:
        grace_end = period_end + timedelta(days=grace_days)
        if now <= period_end:
            effective_status = "active"
            in_grace = False
            days_left = max(0, (period_end - now).days)
            is_active = True
        elif now <= grace_end:
            effective_status = "active"
            in_grace = True
            days_left = max(0, (grace_end - now).days)
            is_active = True
        else:
            effective_status = "expired"
            in_grace = False
            days_left = 0
            is_active = False

    return {
        "organization_id": organization_id,
        "effective_status": effective_status,
        "period_start": period_start,
        "period_end": period_end,
        "billing_cycle": billing_cycle,
        "in_grace": in_grace,
        "days_left": days_left,
        "is_active": is_active,
    }


async def get_subscription_status(
    master_db: AsyncSession,
    organization_id: int
) -> Dict[str, Any]:
    """
    Returns current subscription status object built from get_subscription_state.
    """
    stmt_org = select(Organization).where(Organization.id == organization_id)
    res_org = await master_db.execute(stmt_org)
    org = res_org.scalar_one_or_none()
    if not org:
        raise NotFoundError(f"Organization ID {organization_id} not found in master database")

    state = await get_subscription_state(master_db, organization_id)
    return {
        "organization_id": org.id,
        "org_name": org.org_name,
        "org_status": org.status.value if hasattr(org.status, 'value') else str(org.status),
        "subscription_status": state["effective_status"],
        "period_start": state["period_start"],
        "period_end": state["period_end"],
        "billing_cycle": state["billing_cycle"],
        "in_grace": state["in_grace"],
        "days_left": state["days_left"],
        "is_active": state["is_active"],
    }


async def check_org_active(master_db: AsyncSession, organization_id: int) -> bool:
    """
    Checks if an organization subscription is active (using get_subscription_state).
    """
    state = await get_subscription_state(master_db, organization_id)
    return state["is_active"]


async def require_active_org(master_db: AsyncSession, organization_id: int) -> None:
    """
    Enforces active organization status, raising PaymentRequiredError(402) if not active.
    """
    from app.shared.exceptions import PaymentRequiredError
    state = await get_subscription_state(master_db, organization_id)
    if not state["is_active"]:
        raise PaymentRequiredError("Organization subscription is not active", code="SUBSCRIPTION_INACTIVE")


async def get_org_features(
    master_db: AsyncSession,
    tenant_db: AsyncSession,
    organization_id: int,
) -> List[str]:
    """
    Returns union of features over plans held by at least one ACTIVE user in the org (cached 60s).
    """
    import time
    now = time.time()
    if organization_id in _ORG_FEATURES_CACHE:
        timestamp, features = _ORG_FEATURES_CACHE[organization_id]
        if now - timestamp < 60.0:
            return features

    stmt = select(User.plan_id).where(
        User.status == TenantUserStatus.ACTIVE,
        User.plan_id.isnot(None)
    ).distinct()
    res = await tenant_db.execute(stmt)
    plan_ids = [row[0] for row in res.fetchall() if row[0] is not None]

    if not plan_ids:
        _ORG_FEATURES_CACHE[organization_id] = (now, [])
        return []

    stmt_pf = select(PlanFeature.feature_key).where(PlanFeature.plan_id.in_(plan_ids)).distinct()
    res_pf = await master_db.execute(stmt_pf)
    feature_keys = list(set(res_pf.scalars().all()))

    _ORG_FEATURES_CACHE[organization_id] = (now, feature_keys)
    return feature_keys


def clear_org_features_cache(organization_id: int) -> None:
    """Clears cached org features for an organization."""
    _ORG_FEATURES_CACHE.pop(organization_id, None)


async def org_has_feature(
    master_db: AsyncSession,
    tenant_db: AsyncSession,
    organization_id: int,
    feature_key: str,
) -> bool:
    """
    Checks if the organization has at least one active user whose plan includes feature_key.
    """
    features = await get_org_features(master_db, tenant_db, organization_id)
    return feature_key in features


async def check_feature_access(
    tenant_db: AsyncSession,
    master_db: AsyncSession,
    user: User,
    feature_key: str,
) -> bool:
    """
    Checks if a given feature_key is included in the user's assigned subscription plan.
    Cached in-memory to reduce master DB query load.
    """
    if not user.plan_id:
        return False

    import time
    now_ts = time.time()
    if user.plan_id in _PLAN_FEATURES_CACHE:
        ts, feats = _PLAN_FEATURES_CACHE[user.plan_id]
        if now_ts - ts < 120.0:
            return feature_key in feats

    stmt = select(PlanFeature.feature_key).where(
        PlanFeature.plan_id == user.plan_id,
    )
    res = await master_db.execute(stmt)
    feats = set(res.scalars().all())
    _PLAN_FEATURES_CACHE[user.plan_id] = (now_ts, feats)
    return feature_key in feats


async def get_auto_dialer_plan_ids(master_db: AsyncSession) -> Set[int]:
    """
    Returns a set of plan IDs that contain the 'auto_dialer' feature.
    """
    stmt = select(PlanFeature.plan_id).where(PlanFeature.feature_key == "auto_dialer")
    res = await master_db.execute(stmt)
    return set(res.scalars().all())


async def get_plan_features(master_db: AsyncSession, plan_id: int) -> List[str]:
    """
    Returns feature keys for a given plan ID.
    """
    stmt = select(PlanFeature.feature_key).where(PlanFeature.plan_id == plan_id)
    res = await master_db.execute(stmt)
    return list(res.scalars().all())


# ==============================================================================
# CART & CHECKOUT SERVICES (leadlens.in public pricing & onboarding)
# ==============================================================================

async def calculate_cart(
    master_db: AsyncSession,
    request: CartCalculateRequest,
) -> CartCalculateResponse:
    """
    Calculates line-by-line pricing, coupons (e.g. LEAD20), referral discounts (e.g. REF123),
    18% GST taxes, and totals for the Your Cart & Checkout pages.
    """
    cycle = request.billing_cycle or BillingCycle.MONTHLY

    calculated_items: List[CartCalculatedItem] = []
    plan_subtotal: float = 0.0

    for item in request.items:
        stmt = (
            select(Plan)
            .options(joinedload(Plan.gst_rate), joinedload(Plan.pricing_tiers))
            .where(Plan.id == item.plan_id)
        )
        res = await master_db.execute(stmt)
        plan = res.unique().scalar_one_or_none()
        if not plan:
            raise NotFoundError(f"Plan ID {item.plan_id} not found in catalog")

        unit_price = 0.0
        is_usage_based = False
        usage_rates = None

        if plan.name and "whatsapp" in plan.name.lower():
            is_usage_based = True
            usage_rates = {"text": 0.10, "media": 0.25, "carousel": 0.50}
            unit_price = 0.0
        else:
            for pricing in plan.pricing_tiers:
                if pricing.billing_cycle == cycle:
                    unit_price = float(pricing.price_per_seat)
                    break
            if unit_price == 0.0 and plan.pricing_tiers:
                unit_price = float(plan.pricing_tiers[0].price_per_seat)

        item_total = round(unit_price * item.quantity, 2)
        plan_subtotal += item_total

        gst_val = float(plan.gst_rate.value) if (plan and plan.gst_rate) else 18.0
        gst_title = plan.gst_rate.title if (plan and plan.gst_rate) else f"GST {int(gst_val)}%"

        calculated_items.append(
            CartCalculatedItem(
                plan_id=plan.id,
                name=plan.name,
                tag=plan.tag,
                icon=plan.icon,
                quantity=item.quantity,
                unit_price=unit_price,
                total=item_total,
                is_usage_based=is_usage_based,
                usage_rates=usage_rates,
                gst_rate=gst_val,
                gst_title=gst_title,
                gst_amount=0.0,
            )
        )

    # 1. Duration / Billing Cycle Savings Discount (e.g. 17% for annual, 10% for 6 months)
    duration_discount = 0.0
    duration_discount_percent = 0.0
    duration_discount_message = None
    cycle_val = cycle.value if hasattr(cycle, "value") else str(cycle).lower()
    if "year" in cycle_val or "annual" in cycle_val:
        duration_discount_percent = 17.0
        duration_discount = round(plan_subtotal * (duration_discount_percent / 100.0), 2)
        duration_discount_message = "Annual savings (17% off applied)"
    elif "six" in cycle_val or "half" in cycle_val or "quarter" in cycle_val:
        duration_discount_percent = 10.0
        duration_discount = round(plan_subtotal * (duration_discount_percent / 100.0), 2)
        duration_discount_message = "6-month savings (10% off applied)"

    net_after_duration = max(0.0, plan_subtotal - duration_discount)

    # 2. Coupon discount calculation (Dynamic DB lookup + LEAD20 fallback)
    coupon_discount = 0.0
    coupon_message = None
    if request.coupon_code and request.coupon_code.strip():
        c_code = request.coupon_code.strip().upper()
        from app.modules.coupons.models import Coupon
        stmt_cpn = select(Coupon).where(Coupon.coupon_code.ilike(c_code), Coupon.is_enabled == True)
        db_cpn = (await master_db.execute(stmt_cpn)).scalar_one_or_none()
        if db_cpn:
            now = now_ist()
            v_from = to_ist(db_cpn.valid_from)
            v_till = to_ist(db_cpn.valid_till)
            if v_from <= now <= v_till:
                if db_cpn.min_order_amount and net_after_duration < float(db_cpn.min_order_amount):
                    coupon_message = f"Minimum order amount of ₹{float(db_cpn.min_order_amount):,.2f} required"
                else:
                    if db_cpn.discount_type == "percentage":
                        disc_raw = net_after_duration * (float(db_cpn.discount_value) / 100.0)
                        if db_cpn.max_discount_amount and float(db_cpn.max_discount_amount) > 0:
                            disc_raw = min(disc_raw, float(db_cpn.max_discount_amount))
                        coupon_discount = round(disc_raw, 2)
                        coupon_message = f"{float(db_cpn.discount_value):g}% discount applied"
                    else:
                        coupon_discount = round(min(net_after_duration, float(db_cpn.discount_value)), 2)
                        coupon_message = f"₹{float(db_cpn.discount_value):,.2f} discount applied"
            else:
                coupon_message = f"Coupon code '{request.coupon_code}' is expired or not yet active"
        elif c_code == "LEAD20":
            coupon_discount = round(min(net_after_duration * 0.20, 3000.0), 2)
            coupon_message = "20% discount applied (up to ₹3,000)"
        else:
            coupon_message = f"Coupon code '{request.coupon_code}' is invalid"

    # 3. Referral discount calculation (Dynamic DB lookup + REF123 fallback)
    referral_discount = 0.0
    referral_message = None
    if request.referral_code and request.referral_code.strip():
        r_code = request.referral_code.strip().upper()
        from app.modules.referrals.models import ReferralProgram
        stmt_ref = select(ReferralProgram).where(ReferralProgram.referral_code.ilike(r_code), ReferralProgram.is_enabled == True)
        db_ref = (await master_db.execute(stmt_ref)).scalar_one_or_none()
        net_before_ref = max(0.0, net_after_duration - coupon_discount)
        if db_ref:
            if db_ref.invitee_reward_type == "percentage":
                r_val = net_before_ref * (float(db_ref.invitee_reward_value) / 100.0)
                referral_discount = round(min(net_before_ref, r_val), 2)
                referral_message = f"Referral benefit: {float(db_ref.invitee_reward_value):g}% off"
            else:
                referral_discount = round(min(net_before_ref, float(db_ref.invitee_reward_value)), 2)
                referral_message = f"Referral benefit: ₹{float(db_ref.invitee_reward_value):,.2f} off"
        elif r_code == "REF123":
            referral_discount = round(min(500.0, net_before_ref), 2)
            referral_message = "Referral benefit: ₹500 off"
        else:
            referral_message = f"Referral code '{request.referral_code}' is invalid"

    total_discount = round(duration_discount + coupon_discount + referral_discount, 2)
    net_taxable_amount = round(max(0.0, plan_subtotal - total_discount), 2)

    # Compute apportioned GST per line item
    discount_ratio = (total_discount / plan_subtotal) if plan_subtotal > 0 else 0.0
    total_gst = 0.0
    for cit in calculated_items:
        item_net = cit.total * (1.0 - discount_ratio)
        item_tax = round(item_net * ((cit.gst_rate if cit.gst_rate is not None else 18.0) / 100.0), 2)
        cit.gst_amount = item_tax
        total_gst += item_tax

    total_gst = round(total_gst, 2)
    total_amount = round(net_taxable_amount + total_gst, 2)

    return CartCalculateResponse(
        billing_cycle=cycle.value if hasattr(cycle, "value") else str(cycle),
        items=calculated_items,
        plan_subtotal=round(plan_subtotal, 2),
        duration_discount=duration_discount,
        duration_discount_percent=duration_discount_percent,
        duration_discount_message=duration_discount_message,
        coupon_code=request.coupon_code,
        coupon_discount=coupon_discount,
        coupon_message=coupon_message,
        referral_code=request.referral_code,
        referral_discount=referral_discount,
        referral_message=referral_message,
        total_discount=total_discount,
        net_taxable_amount=net_taxable_amount,
        taxes_gst=total_gst,
        taxes_gst_18=total_gst,
        total_monthly=total_amount,
        total_amount=total_amount,
    )


async def save_or_update_cart(
    master_db: AsyncSession,
    payload: CartSaveRequest,
) -> CartResponse:
    """
    Creates or updates a persistent shopping cart in the Master Database.
    Calculates line items, taxes, discounts, and totals.
    """
    import secrets
    saved_cart: Optional[Cart] = None

    if payload.cart_token and payload.cart_token.strip():
        stmt = select(Cart).where(Cart.cart_token == payload.cart_token.strip())
        res = await master_db.execute(stmt)
        saved_cart = res.scalar_one_or_none()

    now = now_ist()
    if not saved_cart:
        token = payload.cart_token.strip() if payload.cart_token and payload.cart_token.strip() else f"cart_{secrets.token_hex(16)}"
        saved_cart = Cart(
            cart_token=token,
            email=str(payload.email).strip().lower() if payload.email else None,
            billing_cycle=payload.billing_cycle or BillingCycle.MONTHLY,
            coupon_code=payload.coupon_code,
            referral_code=payload.referral_code,
            created_at=now,
            updated_at=now,
        )
        master_db.add(saved_cart)
        await master_db.flush()
    else:
        saved_cart.billing_cycle = payload.billing_cycle or saved_cart.billing_cycle
        saved_cart.coupon_code = payload.coupon_code
        saved_cart.referral_code = payload.referral_code
        if payload.email:
            saved_cart.email = str(payload.email).strip().lower()
        saved_cart.updated_at = now

    # Remove existing items and sync new items
    stmt_del = select(CartItem).where(CartItem.cart_id == saved_cart.id)
    existing_items = list((await master_db.execute(stmt_del)).scalars().all())
    for ei in existing_items:
        await master_db.delete(ei)
    await master_db.flush()

    for item in payload.items:
        if item.quantity > 0:
            ci = CartItem(
                cart_id=saved_cart.id,
                plan_id=item.plan_id,
                quantity=item.quantity,
                created_at=now,
                updated_at=now,
            )
            master_db.add(ci)

    await master_db.commit()

    # Calculate pricing breakdown
    calc_req = CartCalculateRequest(
        billing_cycle=saved_cart.billing_cycle,
        items=payload.items,
        coupon_code=saved_cart.coupon_code,
        referral_code=saved_cart.referral_code,
    )
    calc_res = await calculate_cart(master_db, calc_req)

    return CartResponse(
        cart_token=saved_cart.cart_token,
        email=saved_cart.email,
        created_at=saved_cart.created_at,
        updated_at=saved_cart.updated_at,
        **calc_res.model_dump(),
    )


async def get_cart_by_token(
    master_db: AsyncSession,
    cart_token: str,
) -> CartResponse:
    """
    Retrieves a persistent shopping cart from Master DB by cart_token and computes live breakdown.
    """
    stmt = select(Cart).where(Cart.cart_token == cart_token)
    res = await master_db.execute(stmt)
    cart = res.scalar_one_or_none()
    if not cart:
        raise NotFoundError(f"Cart with token '{cart_token}' not found")

    stmt_items = select(CartItem).where(CartItem.cart_id == cart.id)
    cart_items = list((await master_db.execute(stmt_items)).scalars().all())
    items_input = [CartItemInput(plan_id=item.plan_id, quantity=item.quantity) for item in cart_items]
    calc_req = CartCalculateRequest(
        billing_cycle=cart.billing_cycle,
        items=items_input,
        coupon_code=cart.coupon_code,
        referral_code=cart.referral_code,
    )
    calc_res = await calculate_cart(master_db, calc_req)

    return CartResponse(
        cart_token=cart.cart_token,
        email=cart.email,
        created_at=cart.created_at,
        updated_at=cart.updated_at,
        **calc_res.model_dump(),
    )


async def add_or_update_cart_item(
    master_db: AsyncSession,
    cart_token: str,
    plan_id: int,
    quantity: int,
) -> CartResponse:
    """
    Adds or updates a specific plan's seat quantity in an existing cart.
    """
    stmt = select(Cart).where(Cart.cart_token == cart_token)
    res = await master_db.execute(stmt)
    cart = res.scalar_one_or_none()
    if not cart:
        raise NotFoundError(f"Cart with token '{cart_token}' not found")

    # Validate plan exists
    stmt_p = select(Plan).where(Plan.id == plan_id)
    if not (await master_db.execute(stmt_p)).scalar_one_or_none():
        raise NotFoundError(f"Plan ID {plan_id} not found in catalog")

    now = now_ist()
    stmt_ci = select(CartItem).where(CartItem.cart_id == cart.id, CartItem.plan_id == plan_id)
    ci = (await master_db.execute(stmt_ci)).scalar_one_or_none()

    if ci:
        ci.quantity = quantity
        ci.updated_at = now
    else:
        ci = CartItem(cart_id=cart.id, plan_id=plan_id, quantity=quantity, created_at=now, updated_at=now)
        master_db.add(ci)

    cart.updated_at = now
    await master_db.commit()

    return await get_cart_by_token(master_db, cart_token)


async def remove_cart_item(
    master_db: AsyncSession,
    cart_token: str,
    plan_id: int,
) -> CartResponse:
    """
    Removes a plan item from an existing cart (matching the confirmation modal dialog).
    """
    stmt = select(Cart).where(Cart.cart_token == cart_token)
    res = await master_db.execute(stmt)
    cart = res.scalar_one_or_none()
    if not cart:
        raise NotFoundError(f"Cart with token '{cart_token}' not found")

    stmt_ci = select(CartItem).where(CartItem.cart_id == cart.id, CartItem.plan_id == plan_id)
    ci = (await master_db.execute(stmt_ci)).scalar_one_or_none()
    if ci:
        await master_db.delete(ci)
        cart.updated_at = now_ist()
        await master_db.commit()

    return await get_cart_by_token(master_db, cart_token)


async def clear_cart(
    master_db: AsyncSession,
    cart_token: str,
) -> Dict[str, str]:
    """
    Clears all items from the specified cart.
    """
    stmt = select(Cart).where(Cart.cart_token == cart_token)
    res = await master_db.execute(stmt)
    cart = res.scalar_one_or_none()
    if not cart:
        raise NotFoundError(f"Cart with token '{cart_token}' not found")

    stmt_del = select(CartItem).where(CartItem.cart_id == cart.id)
    items = list((await master_db.execute(stmt_del)).scalars().all())
    for item in items:
        await master_db.delete(item)

    cart.coupon_code = None
    cart.referral_code = None
    cart.updated_at = now_ist()
    await master_db.commit()

    return {"message": "Cart cleared successfully", "cart_token": cart_token}



async def execute_public_checkout(
    master_db: AsyncSession,
    payload: PublicCheckoutRequest,
    email_service: EmailServiceInterface,
) -> PublicCheckoutResponse:
    """
    Executes public client checkout:
    1. Validates uniqueness of official email and GST number.
    2. Calculates official order summary & total.
    3. Provisions dedicated PostgreSQL / SQLite client database.
    4. Sets up Organization with verification_status='pending' and plan_assignment_locked=True.
    5. Creates initial Super Admin in tenant DB and Master DB user_directory (password_set=False).
    6. Stores purchased plan seat quotas in organization_plan_quotas.
    7. Records mock payment as SUCCESS and generates invoice.
    8. Dispatches welcome email with login instructions (NO passwords).
    """
    import secrets
    from app.core.config import settings
    from app.core.database import tenant_db_manager
    from app.modules.organizations.service import create_organization_record, provision_tenant_database_record
    from app.modules.tenant_users.service import create_initial_super_admin
    from app.modules.directory.models import UserDirectory
    from app.modules.directory.service import upsert_user_directory_entry
    from app.modules.registration.models import RegistrationRequest, RegistrationStatus
    from app.modules.registration.schemas import GSTIN_REGEX
    from app.core.security import hash_password, generate_temporary_password

    email_clean = payload.email.strip().lower()

    # 1. Resolve items from cart_token or payload
    checkout_items = list(payload.items or [])
    billing_cycle = payload.billing_cycle
    coupon_code = payload.coupon_code
    referral_code = payload.referral_code

    saved_cart_to_clear: Optional[Cart] = None
    if payload.cart_token and payload.cart_token.strip():
        stmt_c = select(Cart).where(Cart.cart_token == payload.cart_token.strip())
        res_c = await master_db.execute(stmt_c)
        saved_cart_to_clear = res_c.scalar_one_or_none()
        if saved_cart_to_clear:
            if not checkout_items:
                stmt_ci = select(CartItem).where(CartItem.cart_id == saved_cart_to_clear.id)
                saved_items = list((await master_db.execute(stmt_ci)).scalars().all())
                checkout_items = [CartItemInput(plan_id=ci.plan_id, quantity=ci.quantity) for ci in saved_items]
            billing_cycle = saved_cart_to_clear.billing_cycle or billing_cycle
            coupon_code = coupon_code or saved_cart_to_clear.coupon_code
            referral_code = referral_code or saved_cart_to_clear.referral_code

    if not checkout_items:
        raise ValidationError("Cart is empty. Please select at least one plan to complete checkout.", code="EMPTY_CART")

    calc_req = CartCalculateRequest(
        billing_cycle=billing_cycle,
        items=checkout_items,
        coupon_code=coupon_code,
        referral_code=referral_code,
    )
    cart_calc = await calculate_cart(master_db, calc_req)

    now = now_ist()

    # 2. Check if customer is an existing registered organization (Renewal / Plan Purchase flow)
    stmt_dir = select(UserDirectory).where(func.lower(UserDirectory.email) == email_clean)
    res_dir = await master_db.execute(stmt_dir)
    existing_dir = res_dir.scalar_one_or_none()

    if existing_dir:
        # Flow for Existing Organization: Renew / Upgrade without re-provisioning
        from app.modules.organizations.models import TenantDatabase
        stmt_org = select(Organization).where(Organization.id == existing_dir.organization_id)
        org = (await master_db.execute(stmt_org)).scalar_one_or_none()
        if not org:
            raise NotFoundError(f"Organization ID {existing_dir.organization_id} not found")

        # Update GST number if supplied and valid
        gstin_clean = payload.gst_number.strip().upper() if payload.gst_number and payload.gst_number.strip() else None
        if gstin_clean and gstin_clean != org.gst_number:
            if not GSTIN_REGEX.match(gstin_clean):
                raise ValidationError("Invalid GSTIN format. Must be a 15-character string (e.g. 27ABCDE1234F1Z5).")
            stmt_gst = select(Organization).where(Organization.gst_number == gstin_clean, Organization.id != org.id)
            if (await master_db.execute(stmt_gst)).scalar_one_or_none():
                raise ConflictError(f"An organization with GSTIN '{gstin_clean}' is already registered.", code="GST_ALREADY_EXISTS")
            org.gst_number = gstin_clean

        # Update or extend Subscription period_end
        stmt_sub = select(Subscription).where(Subscription.organization_id == org.id)
        sub = (await master_db.execute(stmt_sub)).scalar_one_or_none()

        cycle_chosen = billing_cycle.value if hasattr(billing_cycle, 'value') else str(billing_cycle)
        period_days = 365 if ("year" in cycle_chosen.lower() or "annual" in cycle_chosen.lower()) else (180 if "six" in cycle_chosen.lower() else 30)

        sub_period_end_aware = (
            sub.period_end.replace(tzinfo=IST)
            if (sub and sub.period_end and sub.period_end.tzinfo is None)
            else (sub.period_end if sub else None)
        )
        anchor = sub_period_end_aware if (sub_period_end_aware and sub_period_end_aware > now) else now
        new_period_end = anchor + timedelta(days=period_days)

        if not sub:
            sub = Subscription(
                organization_id=org.id,
                plan_id=checkout_items[0].plan_id,
                status=SubscriptionStatus.ACTIVE,
                billing_cycle=billing_cycle,
                period_start=now,
                period_end=new_period_end,
                created_at=now,
                updated_at=now,
            )
            master_db.add(sub)
        else:
            sub.period_end = new_period_end
            sub.status = SubscriptionStatus.ACTIVE
            sub.billing_cycle = billing_cycle
            sub.updated_at = now
        await master_db.flush()

        # Record Payment & Invoice
        invoice_no = f"INV-{now.strftime('%Y%m')}-{secrets.randbelow(90000) + 10000}"
        payment = Payment(
            organization_id=org.id,
            subscription_id=sub.id,
            amount=cart_calc.total_amount,
            gateway=payload.payment_method or "mock",
            status=PaymentStatus.SUCCESS,
            paid_at=now,
            invoice_no=invoice_no,
            created_at=now,
        )
        master_db.add(payment)

        # Save or update Organization Plan Quotas
        for item in checkout_items:
            if item.quantity > 0:
                stmt_q = select(OrganizationPlanQuota).where(
                    OrganizationPlanQuota.organization_id == org.id,
                    OrganizationPlanQuota.plan_id == item.plan_id,
                )
                quota = (await master_db.execute(stmt_q)).scalar_one_or_none()
                if quota:
                    quota.allocated_seats = max(quota.allocated_seats, item.quantity)
                    quota.updated_at = now
                else:
                    quota = OrganizationPlanQuota(
                        organization_id=org.id,
                        plan_id=item.plan_id,
                        allocated_seats=item.quantity,
                        created_at=now,
                        updated_at=now,
                    )
                    master_db.add(quota)

        # Clean up saved cart if checkout was completed from a saved cart session
        if saved_cart_to_clear:
            await master_db.delete(saved_cart_to_clear)

        await master_db.commit()

        # Dispatch Renewal Confirmation Email
        subject = f"Order Confirmation #{invoice_no} - LeadLens Plan Renewal"
        body = (
            f"Hi {payload.contact_name},\n\n"
            f"Thank you! Your payment of ₹{cart_calc.total_amount:,.2f} has been processed successfully.\n\n"
            f"Order Summary:\n"
            f"Invoice Number: {invoice_no}\n"
            f"Organization Code: {org.org_code}\n"
            f"Subscription Expiry: {new_period_end.strftime('%d %b %Y')}\n\n"
            f"Best regards,\nLeadLens Team"
        )
        try:
            await email_service.send_email(to_email=email_clean, subject=subject, body=body)
        except Exception:
            pass

        stmt_tdb = select(TenantDatabase).where(TenantDatabase.organization_id == org.id)
        tdb = (await master_db.execute(stmt_tdb)).scalar_one_or_none()
        t_name = tdb.db_name if tdb else f"leadlens_tenant_{org.org_code.lower()}"

        return PublicCheckoutResponse(
            organization_id=org.id,
            org_code=org.org_code,
            invoice_no=invoice_no,
            amount_paid=cart_calc.total_amount,
            status="success",
            verification_status=org.verification_status or "verified",
            plan_assignment_locked=org.plan_assignment_locked,
            tenant_db_name=t_name,
            message="Plan renewal and payment completed successfully for your organization.",
            items_breakdown=cart_calc.items,
        )

    # 3. New Client Flow: GST number check if provided
    gstin_clean = payload.gst_number.strip().upper() if payload.gst_number and payload.gst_number.strip() else None
    if gstin_clean:
        if not GSTIN_REGEX.match(gstin_clean):
            raise ValidationError(
                "Invalid GSTIN format. Must be a 15-character string (e.g. 27ABCDE1234F1Z5)."
            )
        stmt_gst = select(Organization).where(Organization.gst_number == gstin_clean)
        res_gst = await master_db.execute(stmt_gst)
        if res_gst.scalar_one_or_none():
            raise ConflictError(
                f"An organization with GSTIN '{gstin_clean}' is already registered.",
                code="GST_ALREADY_EXISTS"
            )
    else:
        gstin_clean = f"TEMP{secrets.token_hex(5).upper()}"

    # 4. Create RegistrationRequest for audit/tracking
    reg_req = RegistrationRequest(
        org_name=payload.org_name.strip(),
        legal_name=payload.legal_name.strip() if payload.legal_name else payload.org_name.strip(),
        gst_number=gstin_clean,
        contact_name=payload.contact_name.strip(),
        email=email_clean,
        phone=payload.phone.strip(),
        address_line_1=payload.address_line_1,
        address_line_2=payload.address_line_2,
        city=payload.city,
        state=payload.state,
        pincode=payload.pincode,
        country=payload.country or "India",
        status=RegistrationStatus.APPROVED,
        created_at=now,
    )
    master_db.add(reg_req)
    await master_db.flush()

    # 5. Create Organization Record
    org = await create_organization_record(master_db, registration_req=reg_req)
    org.verification_status = "pending"
    org.plan_assignment_locked = True
    org.is_verified = False
    org.billing_cycle = payload.billing_cycle
    await master_db.flush()

    # 6. Provision dedicated client database
    tenant_db_rec = await provision_tenant_database_record(master_db, org)

    # 7. Create Super Admin in Tenant Database
    temp_password = generate_temporary_password(16)
    temp_password_hash = hash_password(temp_password)

    tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org.id, master_db)
    async with tenant_session:
        try:
            tenant_super_admin = await create_initial_super_admin(
                tenant_session,
                full_name=payload.contact_name.strip(),
                email=email_clean,
                temp_password_hash=temp_password_hash,
            )
            await tenant_session.commit()
        except Exception:
            await tenant_session.rollback()
            raise

    # 8. Insert into Master DB user_directory (with password_set=False for first-time OTP onboarding)
    dir_entry = await upsert_user_directory_entry(
        master_db=master_db,
        email=email_clean,
        organization_id=org.id,
        org_code=org.org_code,
        tenant_user_id=tenant_super_admin.id,
        role="super_admin",
    )
    dir_entry.password_set = False

    # 9. Create Subscription
    period_days = 365 if payload.billing_cycle == BillingCycle.YEARLY else 30
    sub = Subscription(
        organization_id=org.id,
        status=SubscriptionStatus.ACTIVE,
        period_start=now,
        period_end=now + timedelta(days=period_days),
        created_at=now,
        updated_at=now,
    )
    master_db.add(sub)
    await master_db.flush()

    # 10. Record Payment & Invoice
    invoice_no = f"INV-{now.strftime('%Y%m')}-{secrets.randbelow(90000) + 10000}"
    payment = Payment(
        organization_id=org.id,
        subscription_id=sub.id,
        amount=cart_calc.total_amount,
        gateway=payload.payment_method or "mock",
        status=PaymentStatus.SUCCESS,
        paid_at=now,
        invoice_no=invoice_no,
        created_at=now,
    )
    master_db.add(payment)

    # 11. Save Organization Plan Quotas
    for item in checkout_items:
        if item.quantity > 0:
            quota = OrganizationPlanQuota(
                organization_id=org.id,
                plan_id=item.plan_id,
                allocated_seats=item.quantity,
                created_at=now,
                updated_at=now,
            )
            master_db.add(quota)

    # Clean up saved cart if checkout was completed from a saved cart session
    if saved_cart_to_clear:
        await master_db.delete(saved_cart_to_clear)

    await master_db.commit()

    # 12. Dispatch Welcome Email (Without plain-text password)
    subject = f"Welcome to LeadLens - Order Confirmation #{invoice_no}"
    body = (
        f"Hi {payload.contact_name},\n\n"
        f"Thank you for choosing LeadLens! Your payment of ₹{cart_calc.total_amount:,.2f} has been processed successfully.\n\n"
        f"Order Summary:\n"
        f"Invoice Number: {invoice_no}\n"
        f"Organization Code: {org.org_code}\n\n"
        f"Getting Started:\n"
        f"1. Go to the Admin Portal and log in with your email: {email_clean}\n"
        f"2. You will receive an OTP on your email to verify and set your account password.\n"
        f"3. You can immediately configure designations and onboard your team members.\n"
        f"4. Note: Plan assignments to employees are currently locked pending Owner verification. "
        f"You will receive an email notification as soon as verification is complete.\n\n"
        f"Best regards,\nLeadLens Team"
    )
    try:
        await email_service.send_email(to_email=email_clean, subject=subject, body=body)
    except Exception:
        pass

    return PublicCheckoutResponse(
        organization_id=org.id,
        org_code=org.org_code,
        invoice_no=invoice_no,
        amount_paid=cart_calc.total_amount,
        status="success",
        verification_status="pending",
        plan_assignment_locked=True,
        tenant_db_name=tenant_db_rec.db_name,
        message="Payment processed successfully. Organization database provisioned and pending owner verification.",
        items_breakdown=cart_calc.items,
    )


async def seed_public_plans_if_needed(master_db: AsyncSession) -> None:
    """
    Seeds the four official pricing plans shown on leadlens.in if not already present:
    - Connect (Basic) @ ₹499/user/month
    - Insight (Growth) @ ₹1,999/user/month
    - Intelligence (Most Popular) @ ₹2,999/user/month
    - WhatsApp Plan (Usage Based) @ ₹0/month
    """
    ui_plans = [
        {
            "name": "Connect",
            "tag": "Basic",
            "short_description": "Manage calls and customer leads in one place.",
            "icon": "phone",
            "display_order": 1,
            "monthly_price": 499.0,
            "yearly_price": 4990.0,
            "six_month_price": 2700.0,
            "features": ["call_sync", "admin_dashboard", "app_access_main", "lead_management"],
        },
        {
            "name": "Insight",
            "tag": "Growth",
            "short_description": "Everything to Connect, plus WhatsApp communication.",
            "icon": "message-circle",
            "display_order": 2,
            "monthly_price": 1999.0,
            "yearly_price": 19990.0,
            "six_month_price": 10990.0,
            "features": ["call_sync", "admin_dashboard", "app_access_main", "lead_management", "call_recording"],
        },
        {
            "name": "Intelligence",
            "tag": "Most Popular",
            "short_description": "Connect and Insight, with AI-powered conversation intelligence.",
            "icon": "zap",
            "display_order": 3,
            "monthly_price": 2999.0,
            "yearly_price": 29990.0,
            "six_month_price": 16490.0,
            "features": ["call_sync", "admin_dashboard", "app_access_main", "lead_management", "call_recording", "sentiment_analysis", "ai_sales_insights"],
        },
        {
            "name": "WhatsApp Plan",
            "tag": "Usage Based",
            "short_description": "Run WhatsApp campaigns at your own scale.",
            "icon": "message-circle",
            "display_order": 4,
            "monthly_price": 0.0,
            "yearly_price": 0.0,
            "six_month_price": 0.0,
            "features": ["call_sync", "admin_dashboard"],
        },
    ]

    await seed_fixed_gst_rates(master_db)
    stmt_gst18 = select(GSTRate).where(GSTRate.title == "GST 18%")
    gst_18 = (await master_db.execute(stmt_gst18)).scalar_one_or_none()
    default_gst_id = gst_18.id if gst_18 else None

    for p_data in ui_plans:
        stmt = select(Plan).where(Plan.name == p_data["name"])
        res = await master_db.execute(stmt)
        plan = res.scalar_one_or_none()
        if not plan:
            plan = Plan(
                name=p_data["name"],
                tag=p_data["tag"],
                short_description=p_data["short_description"],
                icon=p_data["icon"],
                display_order=p_data["display_order"],
                status=PlanStatus.PUBLISHED,
                currency="INR",
                gst_rate_id=default_gst_id,
            )
            master_db.add(plan)
            await master_db.flush()

            # Seed pricing
            master_db.add(PlanPricing(plan_id=plan.id, billing_cycle=BillingCycle.MONTHLY, price_per_seat=p_data["monthly_price"]))
            master_db.add(PlanPricing(plan_id=plan.id, billing_cycle=BillingCycle.YEARLY, price_per_seat=p_data["yearly_price"]))
            if p_data["six_month_price"] is not None:
                master_db.add(PlanPricing(plan_id=plan.id, billing_cycle=BillingCycle.SIX_MONTH, price_per_seat=p_data["six_month_price"]))

            # Seed features
            for f_key in p_data["features"]:
                stmt_f = select(Feature).where(Feature.key == f_key)
                if not (await master_db.execute(stmt_f)).scalar_one_or_none():
                    master_db.add(Feature(key=f_key, description=f_key.replace('_', ' ').title()))
                    await master_db.flush()
                master_db.add(PlanFeature(plan_id=plan.id, feature_key=f_key))
        elif plan.gst_rate_id is None and default_gst_id:
            plan.gst_rate_id = default_gst_id

    await master_db.commit()


async def get_onboarding_account_status(
    master_db: AsyncSession,
    auth_payload: dict,
) -> OnboardingStatusResponse:
    """
    Returns current onboarding status, drop-off resume point, or the 'My Products' dashboard
    for clients visiting leadlens.in.
    """
    email = auth_payload.get("email")
    org_id = auth_payload.get("tenant_id") or auth_payload.get("org_id")
    sub = auth_payload.get("sub")

    if not email and sub and "@" in str(sub):
        email = str(sub).strip().lower()
    if email:
        email = email.strip().lower()

    from app.modules.directory.models import UserDirectory
    from app.modules.registration.models import RegistrationRequest

    dir_entry: Optional[UserDirectory] = None
    if email and not org_id:
        stmt_dir = select(UserDirectory).where(func.lower(UserDirectory.email) == email)
        dir_entry = (await master_db.execute(stmt_dir)).scalar_one_or_none()
        if dir_entry:
            org_id = dir_entry.organization_id

    # CASE A: Organization exists (Client has completed payment / checkout)
    if org_id:
        stmt_org = select(Organization).where(Organization.id == int(org_id))
        org = (await master_db.execute(stmt_org)).scalar_one_or_none()
        if org:
            if not dir_entry:
                stmt_dir = select(UserDirectory).where(
                    UserDirectory.organization_id == org.id,
                    UserDirectory.role == "super_admin",
                )
                dir_entry = (await master_db.execute(stmt_dir)).scalars().first()

            # Quotas & Plans
            stmt_q = select(OrganizationPlanQuota).where(OrganizationPlanQuota.organization_id == org.id)
            quotas = list((await master_db.execute(stmt_q)).scalars().all())

            plan_ids = [q.plan_id for q in quotas]
            plans_map: Dict[int, Plan] = {}
            if plan_ids:
                stmt_plans = select(Plan).where(Plan.id.in_(plan_ids))
                for p in (await master_db.execute(stmt_plans)).scalars().all():
                    plans_map[p.id] = p

            # Subscriptions
            stmt_sub = select(Subscription).where(Subscription.organization_id == org.id)
            sub_rec = (await master_db.execute(stmt_sub)).scalar_one_or_none()

            # Payments
            stmt_pay = select(Payment).where(Payment.organization_id == org.id).order_by(Payment.created_at.desc())
            payments = list((await master_db.execute(stmt_pay)).scalars().all())

            # Determine Stage & Review Status
            is_locked = bool(org.plan_assignment_locked)
            is_verified = bool(org.is_verified)
            v_status = str(org.verification_status or "pending").lower()

            if str(org.verification_status or "").lower() == "rejected":
                stage = "REJECTED"
                review_badge = "Rejected"
                review_title = "Organization Verification Declined"
                rej_text = f": {org.rejection_reason}" if org.rejection_reason else ". Please contact support for more information."
                review_msg = f"Your organization verification was declined{rej_text}"
            elif not is_verified or is_locked or v_status == "pending":
                stage = "UNDER_REVIEW"
                review_badge = "Under Scrutiny"
                review_title = "Your account is under review"
                review_msg = "We're verifying your organization details. You'll get an update on your registered email and mobile number soon."
            else:
                stage = "ACTIVE"
                review_badge = "Verified"
                review_title = "Account Verified"
                review_msg = "Your organization is fully verified. You can now assign plans to employees."

            # Build Subscribed Products
            subscribed_products = []
            total_seats = 0
            cycle_str = "Monthly"
            if org.billing_cycle:
                cycle_str = "Yearly" if "year" in str(org.billing_cycle).lower() else "Monthly"

            for q in quotas:
                total_seats += q.allocated_seats
                plan_obj = plans_map.get(q.plan_id)
                p_name = plan_obj.name if plan_obj else f"Plan {q.plan_id}"
                p_tag = plan_obj.tag if plan_obj else "Standard"
                p_icon = plan_obj.icon if plan_obj else "box"
                p_desc = (plan_obj.short_description if plan_obj else "") or ""

                prod_cycle = cycle_str
                if plan_obj and plan_obj.name and "whatsapp" in plan_obj.name.lower():
                    prod_cycle = "Usage Based"

                if v_status == "rejected":
                    prod_status = "rejected"
                    prod_badge = "Verification Declined"
                    prod_msg = f"Declined: {org.rejection_reason or 'Verification declined'}"
                    can_assign_prod = False
                elif is_locked:
                    prod_status = "pending_activation"
                    prod_badge = "Pending Activation"
                    prod_msg = "Awaiting activation"
                    can_assign_prod = False
                else:
                    prod_status = "active"
                    prod_badge = "Active"
                    prod_msg = "Ready for assignment"
                    can_assign_prod = True

                subscribed_products.append(
                    SubscribedProductItem(
                        plan_id=q.plan_id,
                        name=p_name,
                        tag=p_tag,
                        icon=p_icon,
                        description=p_desc,
                        seats=q.allocated_seats,
                        billing_cycle=prod_cycle,
                        status=prod_status,
                        badge=prod_badge,
                        status_message=prod_msg,
                        can_assign=can_assign_prod,
                    )
                )

            # Build Recent Transactions
            recent_txns = []
            for pay in payments:
                txn_code = f"LL-TXN-{pay.paid_at.strftime('%Y%m%d')}-{pay.id:03d}"
                prod_names = ", ".join([p.name for p in plans_map.values()]) or "Subscription Plans"
                pay_status = "Payment Successful" if (hasattr(pay.status, 'value') and pay.status.value == "success") or str(pay.status).lower() == "success" else str(pay.status)
                recent_txns.append(
                    TransactionItem(
                        transaction_id=txn_code,
                        date=pay.paid_at,
                        products=prod_names,
                        amount=float(pay.amount),
                        status=pay_status,
                        invoice_no=pay.invoice_no,
                        invoice_download_url=f"/public/invoices/{pay.invoice_no}",
                    )
                )

            next_renew = sub_rec.period_end if sub_rec else None

            return OnboardingStatusResponse(
                stage=stage,
                resume_step="REJECTED" if v_status == "rejected" else "MY_PRODUCTS",
                message="Account details retrieved successfully.",
                rejection_reason=org.rejection_reason if v_status == "rejected" else None,
                organization=OrganizationAccountSummary(
                    id=org.id,
                    name=org.org_name,
                    org_code=org.org_code,
                    is_verified=is_verified,
                    verification_status=org.verification_status or "pending",
                    plan_assignment_locked=is_locked,
                    rejection_reason=org.rejection_reason,
                    rejected_at=org.rejected_at,
                    password_set=dir_entry.password_set if dir_entry else False,
                    admin_dashboard_url="/admin",
                ),
                review_status=AccountReviewStatus(
                    badge=review_badge,
                    title=review_title,
                    message=review_msg,
                ),
                stats=AccountStats(
                    active_plans_count=len(subscribed_products),
                    total_users=total_seats,
                    next_renewal=next_renew,
                ),
                subscribed_products=subscribed_products,
                recent_transactions=recent_txns,
            )

    # CASE B: No Organization found - check for Cart (Drop-off scenario)
    if email:
        stmt_c = select(Cart).where(func.lower(Cart.email) == email).order_by(Cart.updated_at.desc())
        cart = (await master_db.execute(stmt_c)).scalars().first()
        if cart:
            stmt_ci = select(CartItem).where(CartItem.cart_id == cart.id)
            c_items = list((await master_db.execute(stmt_ci)).scalars().all())
            if c_items:
                cart_resp = await get_cart_by_token(master_db, cart.cart_token)
                return OnboardingStatusResponse(
                    stage="CHECKOUT_PENDING",
                    resume_step="CART_CHECKOUT",
                    message="Welcome back! You have an incomplete order in your cart.",
                    cart_token=cart.cart_token,
                    cart=cart_resp,
                )

        # CASE C: Check for Registration Request (Registered but no cart)
        stmt_reg = select(RegistrationRequest).where(func.lower(RegistrationRequest.email) == email).order_by(RegistrationRequest.created_at.desc())
        reg = (await master_db.execute(stmt_reg)).scalars().first()
        if reg:
            return OnboardingStatusResponse(
                stage="PLAN_SELECTION_PENDING",
                resume_step="CHOOSE_PLANS",
                message="Welcome back! Please select your subscription plans to continue checkout.",
            )

    # CASE D: Not found
    return OnboardingStatusResponse(
        stage="NOT_REGISTERED",
        resume_step="REGISTER",
        message="No account or pending onboarding found for this identity.",
    )


async def get_invoice_details(
    master_db: AsyncSession,
    invoice_no: str,
) -> InvoiceDetailsResponse:
    """
    Retrieves full invoice details by unique invoice number.
    """
    stmt_p = select(Payment).where(Payment.invoice_no == invoice_no)
    pay = (await master_db.execute(stmt_p)).scalar_one_or_none()
    if not pay:
        raise NotFoundError(f"Invoice '{invoice_no}' not found", code="INVOICE_NOT_FOUND")

    stmt_org = select(Organization).where(Organization.id == pay.organization_id)
    org = (await master_db.execute(stmt_org)).scalar_one_or_none()
    if not org:
        raise NotFoundError("Organization linked to this invoice not found")

    stmt_q = select(OrganizationPlanQuota).where(OrganizationPlanQuota.organization_id == org.id)
    quotas = list((await master_db.execute(stmt_q)).scalars().all())

    items = []
    plan_ids = [q.plan_id for q in quotas]
    if plan_ids:
        stmt_plans = select(Plan).where(Plan.id.in_(plan_ids))
        plans = {p.id: p for p in (await master_db.execute(stmt_plans)).scalars().all()}
        for q in quotas:
            p = plans.get(q.plan_id)
            if p:
                cycle = org.billing_cycle or BillingCycle.MONTHLY
                stmt_pr = select(PlanPricing).where(PlanPricing.plan_id == p.id, PlanPricing.billing_cycle == cycle)
                pr = (await master_db.execute(stmt_pr)).scalar_one_or_none()
                unit_price = float(pr.price_per_seat) if pr else 0.0
                items.append(
                    InvoiceItemDetail(
                        plan_id=p.id,
                        name=p.name,
                        tag=p.tag,
                        seats=q.allocated_seats,
                        unit_price=unit_price,
                        total=round(unit_price * q.allocated_seats, 2),
                    )
                )

    cycle_str = "Monthly"
    if org.billing_cycle:
        cycle_str = "Yearly" if "year" in str(org.billing_cycle).lower() else "Monthly"

    txn_code = f"LL-TXN-{pay.paid_at.strftime('%Y%m%d')}-{pay.id:03d}"
    return InvoiceDetailsResponse(
        invoice_no=pay.invoice_no,
        transaction_id=txn_code,
        paid_at=pay.paid_at,
        organization_name=org.org_name,
        org_code=org.org_code,
        gst_number=org.gst_number,
        amount=float(pay.amount),
        gateway=pay.gateway,
        status="Payment Successful" if (hasattr(pay.status, 'value') and pay.status.value == "success") or str(pay.status).lower() == "success" else str(pay.status),
        billing_cycle=cycle_str,
        items=items,
    )




