"""Expand plans table with tag, short_description, icon, status, currency, and updated_at

Revision ID: 0009_expand_plans
Revises: 0008_email_verifications
Create Date: 2026-11-20 16:20:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '0009_expand_plans'
down_revision: Union[str, None] = '0008_email_verifications'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('plans', sa.Column('tag', sa.String(length=100), nullable=True))
    op.add_column('plans', sa.Column('short_description', sa.String(length=255), nullable=True))
    op.add_column('plans', sa.Column('icon', sa.String(length=255), nullable=True))
    op.add_column('plans', sa.Column('status', sa.String(length=50), server_default='published', nullable=False))
    op.add_column('plans', sa.Column('currency', sa.String(length=10), server_default='INR', nullable=False))
    op.add_column('plans', sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column('plans', 'updated_at')
    op.drop_column('plans', 'currency')
    op.drop_column('plans', 'status')
    op.drop_column('plans', 'icon')
    op.drop_column('plans', 'short_description')
    op.drop_column('plans', 'tag')
