"""add customer identity fields to events

Revision ID: ae3bcf6f7845
Revises: 48bf85165597
Create Date: 2026-06-22 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = 'ae3bcf6f7845'
down_revision = '48bf85165597'
branch_labels = None
depends_on = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    tables = inspector.get_table_names()

    if 'events' in tables:
        columns = [col['name'] for col in inspector.get_columns('events')]
        if 'customer_name' not in columns:
            op.add_column('events', sa.Column('customer_name', sa.String(length=255), nullable=True))
        if 'customer_email' not in columns:
            op.add_column('events', sa.Column('customer_email', sa.String(length=255), nullable=True))
        if 'customer_phone' not in columns:
            op.add_column('events', sa.Column('customer_phone', sa.String(length=255), nullable=True))


def downgrade() -> None:
    op.drop_column('events', 'customer_phone')
    op.drop_column('events', 'customer_email')
    op.drop_column('events', 'customer_name')
