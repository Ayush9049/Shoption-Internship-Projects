"""Add plans, features, plan_features, plan_pricing tables and billing_cycle to Master DB

Revision ID: 0003_plans_and_pricing
Revises: 0002_company_metadata
Create Date: 2026-10-01 17:40:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '0003_plans_and_pricing'
down_revision: Union[str, None] = '0002_company_metadata'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Add billing_cycle column to organizations
    op.add_column('organizations', sa.Column('billing_cycle', sa.String(length=50), nullable=True))

    # 2. Create plans table
    op.create_table(
        'plans',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('display_order', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name')
    )

    # 3. Create features table
    op.create_table(
        'features',
        sa.Column('key', sa.String(length=100), nullable=False),
        sa.Column('description', sa.String(length=255), nullable=False),
        sa.PrimaryKeyConstraint('key')
    )

    # 4. Create plan_features table
    op.create_table(
        'plan_features',
        sa.Column('plan_id', sa.Integer(), nullable=False),
        sa.Column('feature_key', sa.String(length=100), nullable=False),
        sa.ForeignKeyConstraint(['feature_key'], ['features.key'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['plan_id'], ['plans.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('plan_id', 'feature_key')
    )

    # 5. Create plan_pricing table
    op.create_table(
        'plan_pricing',
        sa.Column('plan_id', sa.Integer(), nullable=False),
        sa.Column('billing_cycle', sa.String(length=50), nullable=False),
        sa.Column('price_per_seat', sa.Numeric(precision=10, scale=2), nullable=False),
        sa.ForeignKeyConstraint(['plan_id'], ['plans.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('plan_id', 'billing_cycle')
    )


def downgrade() -> None:
    op.drop_table('plan_pricing')
    op.drop_table('plan_features')
    op.drop_table('features')
    op.drop_table('plans')
    op.drop_column('organizations', 'billing_cycle')
