"""Add webhook_secret to organizations table

Revision ID: 0006_add_webhook_secret
Revises: 0005_subscriptions_and_payments
Create Date: 2026-10-07 12:00:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '0006_add_webhook_secret'
down_revision: Union[str, None] = '0005_subscriptions_and_payments'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('organizations', sa.Column('webhook_secret', sa.String(length=255), nullable=True))
    op.create_index(op.f('ix_organizations_webhook_secret'), 'organizations', ['webhook_secret'], unique=True)


def downgrade() -> None:
    op.drop_index(op.f('ix_organizations_webhook_secret'), table_name='organizations')
    op.drop_column('organizations', 'webhook_secret')
