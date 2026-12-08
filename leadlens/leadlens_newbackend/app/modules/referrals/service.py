import json
import math
from datetime import datetime, timedelta
from typing import Optional, Union, List, Any
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.datetime_utils import now_ist, make_ist_aware
from app.modules.referrals.models import ReferralProgram, RewardType
from app.modules.referrals.schemas import (
    ReferralCreateRequest,
    ReferralCreateResponse,
    ReferralListResponse,
    ReferralMetricsSchema,
    ReferralTableItem,
    ReferralPaginationSchema,
    ReferralDeleteResponse,
    ReferralDetailResponse,
)
from app.shared.exceptions import ConflictError, ValidationError, NotFoundError


class ReferralService:

    @staticmethod
    async def create_referral(
        db: AsyncSession,
        payload: ReferralCreateRequest,
        acting_user_id: Optional[int] = None,
    ) -> ReferralCreateResponse:
        """
        Creates a new promotional referral program in Master DB.
        Validates unique referral code, validity bounds, and dual rewards.
        """
        code_clean = payload.referral_code.strip().upper()
        if len(code_clean) < 2:
            raise ValidationError("Referral code must be at least 2 characters long")

        # 1. Uniqueness check in Master DB
        stmt = select(ReferralProgram).where(func.upper(ReferralProgram.referral_code) == code_clean)
        res = await db.execute(stmt)
        if res.scalar_one_or_none():
            raise ConflictError(f"Referral code '{code_clean}' already exists. Please choose a different code.")

        # 2. Date validation
        now = now_ist()
        valid_from = make_ist_aware(payload.valid_from) if payload.valid_from else now
        valid_till = make_ist_aware(payload.valid_till) if payload.valid_till else (now + timedelta(days=90))

        if valid_from and valid_till and valid_from > valid_till:
            raise ValidationError("Valid From date cannot be after Valid Till date")

        # 3. Reward rules validation
        ref_type = payload.referrer_reward_type.lower()
        if ref_type == "percentage" and payload.referrer_reward_value > 100:
            raise ValidationError("Referrer percentage reward cannot exceed 100%")

        inv_type = payload.invitee_reward_type.lower()
        if inv_type == "percentage" and payload.invitee_reward_value > 100:
            raise ValidationError("Invitee percentage reward cannot exceed 100%")

        # 4. Applicable plans formatting
        app_plans = payload.applicable_plans
        if isinstance(app_plans, list):
            plans_str = ",".join(str(p).strip() for p in app_plans)
        elif isinstance(app_plans, str):
            plans_str = app_plans.strip()
        else:
            plans_str = "all"

        program = ReferralProgram(
            program_name=payload.program_name.strip(),
            referral_code=code_clean,
            program_description=payload.program_description.strip() if payload.program_description else None,
            referrer_reward_type=ref_type,
            referrer_reward_value=float(payload.referrer_reward_value),
            invitee_reward_type=inv_type,
            invitee_reward_value=float(payload.invitee_reward_value),
            applicable_plans=plans_str or "all",
            valid_from=valid_from,
            valid_till=valid_till,
            max_uses_per_referrer=int(payload.max_uses_per_referrer) if payload.max_uses_per_referrer is not None else None,
            total_program_limit=int(payload.total_program_limit) if payload.total_program_limit is not None else None,
            conversions_count=0,
            total_rewards_given=0.0,
            is_enabled=payload.is_enabled,
            created_by=acting_user_id,
            created_at=now,
            updated_at=now,
        )

        db.add(program)
        await db.commit()
        await db.refresh(program)

        share_link = f"https://leadlens.in/join?ref={program.referral_code}"

        return ReferralCreateResponse(
            id=program.id,
            program_name=program.program_name,
            referral_code=program.referral_code,
            program_description=program.program_description,
            referrer_reward_type=program.referrer_reward_type,
            referrer_reward_value=float(program.referrer_reward_value),
            referrer_reward_label=program.referrer_reward_label,
            invitee_reward_type=program.invitee_reward_type,
            invitee_reward_value=float(program.invitee_reward_value),
            invitee_reward_label=program.invitee_reward_label,
            applicable_plans=program.applicable_plans,
            valid_from=program.valid_from,
            valid_till=program.valid_till,
            validity_label=program.validity_label,
            status=program.computed_status.capitalize(),
            is_enabled=program.is_enabled,
            max_uses_per_referrer=program.max_uses_per_referrer,
            total_program_limit=program.total_program_limit,
            conversions_count=program.conversions_count,
            share_link=share_link,
            message="Your referral program is successfully created. You can now share the referral code and start tracking conversions.",
        )

    @staticmethod
    async def list_referrals(
        db: AsyncSession,
        status: Optional[str] = None,
        search: Optional[str] = None,
        page: int = 1,
        per_page: int = 10,
    ) -> ReferralListResponse:
        """
        Lists promotional referral programs with live metric cards and pagination.
        Powers:
        1. 4 Metric Cards (Total Referrals, Successful Conversions, Rewards Given, Conversion Rate)
        2. Referral Table with Search, Status filter, and Pagination
        """
        stmt = select(ReferralProgram).order_by(ReferralProgram.created_at.desc())
        res = await db.execute(stmt)
        all_programs = res.scalars().all()

        # 1. Calculate live metrics across all programs
        total_conv = sum(p.conversions_count for p in all_programs)
        total_rewards = sum(float(p.total_rewards_given or 0.0) for p in all_programs)
        total_refs = sum(p.total_referrals for p in all_programs)
        # Ensure total_referrals >= successful_conversions for clean math
        effective_refs = max(total_refs, total_conv)

        conv_rate = round((total_conv / effective_refs) * 100, 1) if effective_refs > 0 else 0.0

        rewards_label = f"₹{int(total_rewards):,}" if total_rewards == int(total_rewards) else f"₹{total_rewards:,.2f}"
        conv_rate_label = f"{int(conv_rate) if conv_rate == int(conv_rate) else conv_rate}%"

        metrics = ReferralMetricsSchema(
            total_referrals=effective_refs,
            successful_conversions=total_conv,
            rewards_given=total_rewards,
            rewards_given_label=rewards_label,
            conversion_rate=conv_rate,
            conversion_rate_label=conv_rate_label,
        )

        # 2. Filter programs by search query
        filtered = list(all_programs)
        if search and search.strip():
            s = search.strip().lower()
            filtered = [
                p for p in filtered
                if (s in p.referral_code.lower())
                or (s in p.program_name.lower())
                or (p.program_description and s in p.program_description.lower())
            ]

        # 3. Filter programs by status ('all', 'active', 'scheduled', 'expired')
        if status and status.strip().lower() not in ["", "all"]:
            target_status = status.strip().lower()
            filtered = [p for p in filtered if p.computed_status == target_status]

        # 4. Pagination
        total_filtered = len(filtered)
        per_page_clean = max(1, min(per_page, 100))
        page_clean = max(1, page)
        total_pages = max(1, math.ceil(total_filtered / per_page_clean)) if total_filtered > 0 else 1
        start_idx = (page_clean - 1) * per_page_clean
        end_idx = start_idx + per_page_clean
        page_items = filtered[start_idx:end_idx]

        # 5. Build Table Items
        items: List[ReferralTableItem] = []
        for p in page_items:
            share_link = f"https://leadlens.in/join?ref={p.referral_code}"

            items.append(
                ReferralTableItem(
                    id=p.id,
                    referral_code=p.referral_code,
                    program_name=p.program_name,
                    program_description=p.program_description,
                    reward_for_referrer=p.reward_for_referrer,
                    reward_for_invitee=p.reward_for_invitee,
                    referrer_reward_label=p.referrer_reward_label,
                    invitee_reward_label=p.invitee_reward_label,
                    referrer_reward_type=p.referrer_reward_type,
                    referrer_reward_value=float(p.referrer_reward_value),
                    invitee_reward_type=p.invitee_reward_type,
                    invitee_reward_value=float(p.invitee_reward_value),
                    applicable_plans=p.applicable_plans,
                    validity=p.validity_label,
                    valid_from=p.valid_from,
                    valid_till=p.valid_till,
                    conversions=p.conversions_count,
                    conversions_count=p.conversions_count,
                    total_referrals=p.total_referrals,
                    max_uses_per_referrer=p.max_uses_per_referrer,
                    total_program_limit=p.total_program_limit,
                    status=p.computed_status.capitalize(),
                    is_enabled=p.is_enabled,
                    share_link=share_link,
                    created_at=p.created_at,
                )
            )

        pagination = ReferralPaginationSchema(
            page=page_clean,
            per_page=per_page_clean,
            total=total_filtered,
            total_pages=total_pages,
            has_next=page_clean < total_pages,
            has_prev=page_clean > 1,
        )

        return ReferralListResponse(
            metrics=metrics,
            pagination=pagination,
            items=items,
        )

    @staticmethod
    async def delete_referral(
        db: AsyncSession,
        referral_id: int,
    ) -> ReferralDeleteResponse:
        """
        Deletes a referral program by ID from Master DB.
        """
        stmt = select(ReferralProgram).where(ReferralProgram.id == referral_id)
        res = await db.execute(stmt)
        program = res.scalar_one_or_none()
        if not program:
            raise NotFoundError(f"Referral program with ID {referral_id} not found")

        code = program.referral_code
        await db.delete(program)
        await db.commit()

        return ReferralDeleteResponse(
            id=referral_id,
            referral_code=code,
            message=f"Referral program '{code}' deleted successfully",
        )

    @staticmethod
    async def get_referral_detail(
        db: AsyncSession,
        referral_id: int,
    ) -> ReferralDetailResponse:
        """
        Retrieves complete details of a single referral program for View Details screen
        and pre-populating the Edit Referral Form.
        """
        stmt = select(ReferralProgram).where(ReferralProgram.id == referral_id)
        res = await db.execute(stmt)
        program = res.scalar_one_or_none()
        if not program:
            raise NotFoundError(f"Referral program with ID {referral_id} not found")

        total_rewards = float(program.total_rewards_given or 0.0)
        rewards_label = f"₹{int(total_rewards):,}" if total_rewards == int(total_rewards) else f"₹{total_rewards:,.2f}"

        eff_refs = max(program.total_referrals, program.conversions_count)
        conv_rate = round((program.conversions_count / eff_refs) * 100, 1) if eff_refs > 0 else 0.0
        conv_rate_label = f"{int(conv_rate) if conv_rate == int(conv_rate) else conv_rate}%"

        share_link = f"https://leadlens.in/join?ref={program.referral_code}"

        return ReferralDetailResponse(
            id=program.id,
            program_name=program.program_name,
            referral_code=program.referral_code,
            program_description=program.program_description,
            referrer_reward_type=program.referrer_reward_type,
            referrer_reward_value=float(program.referrer_reward_value),
            referrer_reward_label=program.referrer_reward_label,
            reward_for_referrer=program.reward_for_referrer,
            invitee_reward_type=program.invitee_reward_type,
            invitee_reward_value=float(program.invitee_reward_value),
            invitee_reward_label=program.invitee_reward_label,
            reward_for_invitee=program.reward_for_invitee,
            applicable_plans=program.applicable_plans,
            valid_from=program.valid_from,
            valid_till=program.valid_till,
            validity_label=program.validity_label,
            max_uses_per_referrer=program.max_uses_per_referrer,
            total_program_limit=program.total_program_limit,
            is_enabled=program.is_enabled,
            status=program.computed_status.capitalize(),
            conversions=program.conversions_count,
            conversions_count=program.conversions_count,
            total_referrals=program.total_referrals,
            total_rewards_given=total_rewards,
            total_rewards_given_label=rewards_label,
            conversion_rate=conv_rate,
            conversion_rate_label=conv_rate_label,
            share_link=share_link,
            created_at=program.created_at,
            updated_at=program.updated_at,
        )



