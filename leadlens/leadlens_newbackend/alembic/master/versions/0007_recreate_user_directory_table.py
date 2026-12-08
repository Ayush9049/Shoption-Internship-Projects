"""Recreate user_directory table for email-first tenant login

Revision ID: 0007_user_directory
Revises: 0006_add_webhook_secret
Create Date: 2026-11-19 18:00:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '0007_user_directory'
down_revision: Union[str, None] = '0006_add_webhook_secret'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'user_directory',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('email', sa.String(length=255), nullable=False),
        sa.Column('organization_id', sa.Integer(), nullable=False),
        sa.Column('org_code', sa.String(length=50), nullable=False),
        sa.Column('tenant_user_id', sa.Integer(), nullable=False),
        sa.Column('role', sa.String(length=50), server_default='employee', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['organization_id'], ['organizations.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('email')
    )
    op.create_index(op.f('ix_user_directory_email'), 'user_directory', ['email'], unique=True)
    op.create_index(op.f('ix_user_directory_organization_id'), 'user_directory', ['organization_id'], unique=False)
    op.create_index(op.f('ix_user_directory_org_code'), 'user_directory', ['org_code'], unique=False)
    op.create_index('ix_user_directory_email_lookup', 'user_directory', ['email'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_user_directory_email_lookup', table_name='user_directory')
    op.drop_index(op.f('ix_user_directory_org_code'), table_name='user_directory')
    op.drop_index(op.f('ix_user_directory_organization_id'), table_name='user_directory')
    op.drop_index(op.f('ix_user_directory_email'), table_name='user_directory')
    op.drop_table('user_directory')
