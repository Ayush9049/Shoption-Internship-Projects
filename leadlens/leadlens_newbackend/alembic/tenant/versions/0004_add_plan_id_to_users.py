"""Add plan_id column to users table in Tenant DB

Revision ID: 0004_user_plan_id
Revises: 0003_hierarchy_permissions
Create Date: 2026-10-01 17:40:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '0004_user_plan_id'
down_revision: Union[str, None] = '0003_hierarchy_permissions'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add plan_id to users table (logical reference to master plans.id, no DB FK constraint)
    op.add_column('users', sa.Column('plan_id', sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column('users', 'plan_id')
