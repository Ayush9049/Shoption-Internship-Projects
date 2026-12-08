"""Drop user_directory table for org_code based tenant login architecture

Revision ID: 0004_drop_user_directory
Revises: 0003_plans_and_pricing
Create Date: 2026-10-06 12:00:00

BREAKING SCHEMA CHANGE:
-----------------------
This migration drops the `user_directory` table from the master database.
Login resolution is now performed using `org_code` + `email` directly against the tenant database,
eliminating global email uniqueness constraints and cross-database user mirroring.
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '0004_drop_user_directory'
down_revision: Union[str, None] = '0003_plans_and_pricing'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Drop index and table user_directory from master database
    op.drop_index(op.f('ix_user_directory_login_identifier'), table_name='user_directory')
    op.drop_table('user_directory')


def downgrade() -> None:
    # Re-create user_directory table if downgraded
    op.create_table(
        'user_directory',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('login_identifier', sa.String(length=255), nullable=False),
        sa.Column('organization_id', sa.Integer(), nullable=False),
        sa.Column('tenant_user_id', sa.Integer(), nullable=False),
        sa.Column('role', sa.Enum('SUPER_ADMIN', 'ADMIN', 'EMPLOYEE', name='userrole'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['organization_id'], ['organizations.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('login_identifier')
    )
    op.create_index(op.f('ix_user_directory_login_identifier'), 'user_directory', ['login_identifier'], unique=True)
