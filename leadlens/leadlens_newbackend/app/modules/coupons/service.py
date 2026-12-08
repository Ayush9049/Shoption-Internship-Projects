import json
import math
from datetime import datetime, timedelta
from typing import Optional, Union, List, Any
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.datetime_utils import now_ist, make_ist_aware
from app.modules.coupons.models import Coupon, DiscountType, DiscountTarget
from app.modules.coupons.schemas import (
    CouponCreateRequest,
    CouponCreateResponse,
    CouponListResponse,
    CouponMetricsSchema,
    CouponTableItem,
    CouponPaginationSchema,
    CouponStatusUpdateRequest,
    CouponStatusUpdateResponse,
    CouponDeleteResponse,
    CouponDetailResponse,
    OrderConditionsSchema,
    CustomerConditionsSchema,
)
from app.shared.exceptions import ConflictError, ValidationError, NotFoundError


class CouponService:

    @staticmethod
    async def create_coupon(
        db: AsyncSession,
        payload: CouponCreateRequest,
        acting_user_id: Optional[int] = None,
    ) -> CouponCreateResponse:
        """
        Creates a new custom promotional coupon in Master DB.
        Validates unique coupon code, date validity bounds, and discount rules.
        """
        code_clean = payload.coupon_code.strip().upper()
        if len(code_clean) < 2:
            raise ValidationError("Coupon code must be at least 2 characters long")

        # 1. Uniqueness check in Master DB
        stmt = select(Coupon).where(func.upper(Coupon.coupon_code) == code_clean)
        res = await db.execute(stmt)
        if res.scalar_one_or_none():
            raise ConflictError(f"Coupon code '{code_clean}' already exists. Please choose a different code.")

        # 2. Date validation
        now = now_ist()
        valid_from = make_ist_aware(payload.valid_from) if payload.valid_from else now
        valid_till = make_ist_aware(payload.valid_till) if payload.valid_till else (now + timedelta(days=90))

        if valid_from and valid_till and valid_from > valid_till:
            raise ValidationError("Valid From date cannot be after Valid Till date")

        # 3. Discount rules validation
        d_type = payload.discount_type.lower()
        if d_type not in ["percentage", "amount"]:
            raise ValidationError("Discount type must be either 'percentage' or 'amount'")

        if d_type == "percentage" and payload.discount_value > 100:
            raise ValidationError("Percentage discount cannot exceed 100%")

        if payload.max_discount_amount is not None and payload.max_discount_amount < 0:
            raise ValidationError("Maximum discount amount cannot be negative")

        # 4. Applicable plans formatting
        app_plans = payload.applicable_plans
        if isinstance(app_plans, list):
            plans_str = ",".join(str(p) for p in app_plans)
        elif isinstance(app_plans, str):
            plans_str = app_plans.strip()
        else:
            plans_str = "all"

        coupon = Coupon(
            coupon_code=code_clean,
            coupon_name=payload.coupon_name.strip() if payload.coupon_name else code_clean,
            coupon_description=payload.coupon_description.strip() if payload.coupon_description else None,
            is_enabled=payload.is_enabled,
            discount_type=d_type,
            discount_value=float(payload.discount_value),
            max_discount_amount=float(payload.max_discount_amount) if payload.max_discount_amount is not None else None,
            apply_discount_on=payload.apply_discount_on,
            min_order_amount=float(payload.min_order_amount or 0.0),
            min_quantity=int(payload.min_quantity or 0),
            max_quantity=int(payload.max_quantity or 0),
            applicable_customer_group=payload.applicable_customer_group or "all",
            applicable_plans=plans_str or "all",
            valid_from=valid_from,
            valid_till=valid_till,
            max_usage_global=int(payload.max_usage_global) if payload.max_usage_global is not None else None,
            usage_count=int(payload.usage_count or 0),
            per_user_limit=int(payload.per_user_limit or 1),
            created_by=acting_user_id,
            created_at=now,
            updated_at=now,
        )

        db.add(coupon)
        await db.commit()
        await db.refresh(coupon)

        share_link = f"https://leadlens.in/checkout?coupon={coupon.coupon_code}"

        return CouponCreateResponse(
            id=coupon.id,
            coupon_code=coupon.coupon_code,
            coupon_name=coupon.coupon_name,
            coupon_description=coupon.coupon_description,
            discount_type=coupon.discount_type,
            discount_value=float(coupon.discount_value),
            max_discount_amount=float(coupon.max_discount_amount) if coupon.max_discount_amount is not None else None,
            discount_label=coupon.discount_label,
            valid_from=coupon.valid_from,
            valid_till=coupon.valid_till,
            validity_label=coupon.validity_label,
            status=coupon.computed_status.capitalize(),
            is_enabled=coupon.is_enabled,
            max_usage_global=coupon.max_usage_global,
            usage_count=coupon.usage_count,
            per_user_limit=coupon.per_user_limit,
            share_link=share_link,
            message="Your coupon code has been created and is ready to be shared with customers.",
        )

    @staticmethod
    async def list_coupons(
        db: AsyncSession,
        status: Optional[str] = None,
        search: Optional[str] = None,
        page: int = 1,
        per_page: int = 10,
    ) -> CouponListResponse:
        """
        Lists promotional coupons with live metric counts and pagination.
        Powers:
        1. 4 Metric Cards (Total Coupons, Active, Scheduled, Expired)
        2. Status Filter Tabs (All, Active, Scheduled, Expired with live counters)
        3. Data Table with Search and Pagination
        """
        stmt = select(Coupon).order_by(Coupon.created_at.desc())
        res = await db.execute(stmt)
        all_coupons = res.scalars().all()

        # 1. Calculate live metrics across all coupons
        total_coupons = len(all_coupons)
        active_count = sum(1 for c in all_coupons if c.computed_status == "active")
        scheduled_count = sum(1 for c in all_coupons if c.computed_status == "scheduled")
        expired_count = sum(1 for c in all_coupons if c.computed_status == "expired")

        metrics = CouponMetricsSchema(
            total_coupons=total_coupons,
            active=active_count,
            scheduled=scheduled_count,
            expired=expired_count,
        )

        # 2. Filter coupons by search query
        filtered = list(all_coupons)
        if search and search.strip():
            s = search.strip().lower()
            filtered = [
                c for c in filtered
                if (s in c.coupon_code.lower())
                or (c.coupon_name and s in c.coupon_name.lower())
                or (c.coupon_description and s in c.coupon_description.lower())
            ]

        # 3. Filter coupons by status tab ('all', 'active', 'scheduled', 'expired')
        if status and status.strip().lower() not in ["", "all"]:
            target_status = status.strip().lower()
            filtered = [c for c in filtered if c.computed_status == target_status]

        # 4. Pagination
        total_filtered = len(filtered)
        per_page_clean = max(1, min(per_page, 100))
        page_clean = max(1, page)
        total_pages = max(1, math.ceil(total_filtered / per_page_clean)) if total_filtered > 0 else 1
        start_idx = (page_clean - 1) * per_page_clean
        end_idx = start_idx + per_page_clean
        page_items = filtered[start_idx:end_idx]

        # 5. Build Table Items
        items: List[CouponTableItem] = []
        for c in page_items:
            # Map applicable_plans to user-friendly label
            app_on = c.applicable_plans or "All Plans"
            if app_on.lower() == "all":
                app_on = "All Plans"
            elif app_on.lower() == "renewal":
                app_on = "Plan Renewal"

            # Format discount label with title case e.g. "10% Off", "₹500 Off"
            discount_str = c.discount_label.replace("OFF", "Off")

            # Usage string e.g. "0/100", "24/500"
            max_usage = str(c.max_usage_global) if c.max_usage_global is not None else "∞"
            usage_str = f"{c.usage_count}/{max_usage}"

            share_link = f"https://leadlens.in/checkout?coupon={c.coupon_code}"

            items.append(
                CouponTableItem(
                    id=c.id,
                    coupon_code=c.coupon_code,
                    coupon_name=c.coupon_name or c.coupon_code,
                    coupon_description=c.coupon_description,
                    discount=discount_str,
                    discount_type=c.discount_type,
                    discount_value=float(c.discount_value),
                    max_discount_amount=float(c.max_discount_amount) if c.max_discount_amount is not None else None,
                    applicable_on=app_on,
                    validity=c.validity_label,
                    valid_from=c.valid_from,
                    valid_till=c.valid_till,
                    usage=usage_str,
                    usage_count=c.usage_count,
                    max_usage_global=c.max_usage_global,
                    per_user_limit=c.per_user_limit,
                    status=c.computed_status.capitalize(),
                    is_enabled=c.is_enabled,
                    share_link=share_link,
                    created_at=c.created_at,
                )
            )

        pagination = CouponPaginationSchema(
            page=page_clean,
            per_page=per_page_clean,
            total=total_filtered,
            total_pages=total_pages,
            has_next=page_clean < total_pages,
            has_prev=page_clean > 1,
        )

        return CouponListResponse(
            metrics=metrics,
            pagination=pagination,
            items=items,
        )

    @staticmethod
    async def toggle_coupon_status(
        db: AsyncSession,
        coupon_id: int,
        payload: Optional[CouponStatusUpdateRequest] = None,
    ) -> CouponStatusUpdateResponse:
        """
        Quick toggle active/inactive status for a coupon.
        Accepts optional payload:
        - is_enabled: bool
        - status: 'active' or 'inactive'
        If body is empty/None, toggles the current state.
        """
        stmt = select(Coupon).where(Coupon.id == coupon_id)
        res = await db.execute(stmt)
        coupon = res.scalar_one_or_none()
        if not coupon:
            raise NotFoundError(f"Coupon with ID {coupon_id} not found")

        if payload is not None and (payload.is_enabled is not None or payload.status is not None):
            if payload.is_enabled is not None:
                coupon.is_enabled = bool(payload.is_enabled)
            elif payload.status is not None:
                coupon.is_enabled = payload.status.strip().lower() in ["active", "enabled", "true", "1"]
        else:
            # Toggle current state
            coupon.is_enabled = not coupon.is_enabled

        coupon.updated_at = now_ist()
        await db.commit()
        await db.refresh(coupon)

        status_display = coupon.computed_status.capitalize()
        msg = f"Coupon '{coupon.coupon_code}' status updated to {status_display}."

        return CouponStatusUpdateResponse(
            id=coupon.id,
            coupon_code=coupon.coupon_code,
            is_enabled=coupon.is_enabled,
            status=status_display,
            message=msg,
        )

    @staticmethod
    async def delete_coupon(
        db: AsyncSession,
        coupon_id: int,
    ) -> CouponDeleteResponse:
        """
        Deletes a coupon by ID from Master DB.
        """
        stmt = select(Coupon).where(Coupon.id == coupon_id)
        res = await db.execute(stmt)
        coupon = res.scalar_one_or_none()
        if not coupon:
            raise NotFoundError(f"Coupon with ID {coupon_id} not found")

        code = coupon.coupon_code
        await db.delete(coupon)
        await db.commit()

        return CouponDeleteResponse(
            id=coupon_id,
            coupon_code=code,
            message=f"Coupon '{code}' deleted successfully",
        )

    @staticmethod
    async def get_coupon_detail(
        db: AsyncSession,
        coupon_id: int,
    ) -> CouponDetailResponse:
        """
        Retrieves complete details of a single coupon for View Details and Edit screen.
        """
        stmt = select(Coupon).where(Coupon.id == coupon_id)
        res = await db.execute(stmt)
        coupon = res.scalar_one_or_none()
        if not coupon:
            raise NotFoundError(f"Coupon with ID {coupon_id} not found")

        order_conditions = OrderConditionsSchema(
            min_order_amount=float(coupon.min_order_amount or 0.0),
            min_quantity=int(coupon.min_quantity or 0),
            max_quantity=int(coupon.max_quantity or 0),
        )

        customer_conditions = CustomerConditionsSchema(
            applicable_customer_group=coupon.applicable_customer_group or "all",
            applicable_plans=coupon.applicable_plans or "all",
            valid_from=coupon.valid_from,
            valid_till=coupon.valid_till,
            max_usage_global=coupon.max_usage_global,
            usage_count=coupon.usage_count,
            per_user_limit=coupon.per_user_limit,
        )

        share_link = f"https://leadlens.in/checkout?coupon={coupon.coupon_code}"

        return CouponDetailResponse(
            id=coupon.id,
            coupon_code=coupon.coupon_code,
            coupon_name=coupon.coupon_name or coupon.coupon_code,
            coupon_description=coupon.coupon_description,
            is_enabled=coupon.is_enabled,
            status=coupon.computed_status.capitalize(),
            discount_type=coupon.discount_type,
            discount_value=float(coupon.discount_value),
            max_discount_amount=float(coupon.max_discount_amount) if coupon.max_discount_amount is not None else None,
            discount_label=coupon.discount_label,
            apply_discount_on=coupon.apply_discount_on,
            order_conditions=order_conditions,
            customer_conditions=customer_conditions,
            validity_label=coupon.validity_label,
            share_link=share_link,
            created_at=coupon.created_at,
            updated_at=coupon.updated_at,
        )



