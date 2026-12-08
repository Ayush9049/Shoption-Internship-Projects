"""Add verification, plan assignment lock, plan quotas, login otps, and password set flags

Revision ID: 0010_new_onboarding_payment_flow
Revises: 0009_expand_plans
Create Date: 2026-11-21 18:30:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = '0010_new_onboarding_payment_flow'
down_revision: Union[str, None] = '0009_expand_plans'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Add columns to organizations
    op.add_column('organizations', sa.Column('verification_status', sa.String(length=50), server_default='pending', nullable=False))
    op.add_column('organizations', sa.Column('plan_assignment_locked', sa.Boolean(), server_default=sa.true(), nullable=False))
    op.add_column('organizations', sa.Column('is_verified', sa.Boolean(), server_default=sa.false(), nullable=False))
    op.add_column('organizations', sa.Column('verified_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('organizations', sa.Column('verified_by', sa.Integer(), sa.ForeignKey('owner_users.id', ondelete='SET NULL'), nullable=True))

    # 2. Add password_set column to user_directory
    op.add_column('user_directory', sa.Column('password_set', sa.Boolean(), server_default=sa.false(), nullable=False))

    # 3. Create organization_plan_quotas table
    op.create_table(
        'organization_plan_quotas',
        sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column('organization_id', sa.Integer(), sa.ForeignKey('organizations.id', ondelete='CASCADE'), nullable=False),
        sa.Column('plan_id', sa.Integer(), sa.ForeignKey('plans.id', ondelete='CASCADE'), nullable=False),
        sa.Column('allocated_seats', sa.Integer(), server_default='0', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint('organization_id', 'plan_id', name='uq_org_plan_quota'),
    )
    op.create_index('ix_org_plan_quotas_org_id', 'organization_plan_quotas', ['organization_id'])
    op.create_index('ix_org_plan_quotas_plan_id', 'organization_plan_quotas', ['plan_id'])

    # 4. Create login_otps table
    op.create_table(
        'login_otps',
        sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column('email', sa.String(length=255), nullable=False),
        sa.Column('otp_code_hash', sa.String(length=255), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('is_verified', sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column('verified_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('attempts', sa.Integer(), server_default='0', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index('ix_login_otps_email', 'login_otps', ['email'])


def downgrade() -> None:
    op.drop_index('ix_login_otps_email', table_name='login_otps')
    op.drop_table('login_otps')

    op.drop_index('ix_org_plan_quotas_plan_id', table_name='organization_plan_quotas')
    op.drop_index('ix_org_plan_quotas_org_id', table_name='organization_plan_quotas')
    op.drop_table('organization_plan_quotas')

    op.drop_column('user_directory', 'password_set')

    op.drop_column('organizations', 'verified_by')
    op.drop_column('organizations', 'verified_at')
    op.drop_column('organizations', 'is_verified')
    op.drop_column('organizations', 'plan_assignment_locked')
    op.drop_column('organizations', 'verification_status')
