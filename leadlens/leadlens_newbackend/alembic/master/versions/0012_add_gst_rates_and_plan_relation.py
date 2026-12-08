"""Add gst_rates table and link to plans

Revision ID: 0012_add_gst_rates
Revises: 0011_add_cart_tables
Create Date: 2026-11-22 15:45:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = '0012_add_gst_rates'
down_revision: Union[str, None] = '0011_add_cart_tables'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'gst_rates',
        sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column('title', sa.String(length=100), nullable=False),
        sa.Column('gst_treatment', sa.String(length=100), nullable=False),
        sa.Column('company', sa.String(length=100), server_default='LeadLens', nullable=False),
        sa.Column('value', sa.Numeric(precision=5, scale=2), server_default='18.00', nullable=False),
        sa.Column('is_enabled', sa.Boolean(), server_default=sa.text('1'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index('ix_gst_rates_title', 'gst_rates', ['title'], unique=True)

    with op.batch_alter_table('plans', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('gst_rate_id', sa.Integer(), sa.ForeignKey('gst_rates.id', ondelete='SET NULL'), nullable=True)
        )


def downgrade() -> None:
    with op.batch_alter_table('plans', schema=None) as batch_op:
        batch_op.drop_column('gst_rate_id')

    op.drop_index('ix_gst_rates_title', table_name='gst_rates')
    op.drop_table('gst_rates')
