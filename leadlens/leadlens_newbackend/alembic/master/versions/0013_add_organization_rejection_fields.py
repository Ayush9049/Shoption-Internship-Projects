"""Add rejection_reason, rejected_at, and rejected_by to organizations

Revision ID: 0013_add_rejection_fields
Revises: 0012_add_gst_rates
Create Date: 2026-11-23 12:05:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = '0013_add_rejection_fields'
down_revision: Union[str, None] = '0012_add_gst_rates'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('organizations', schema=None) as batch_op:
        batch_op.add_column(sa.Column('rejection_reason', sa.Text(), nullable=True))
        batch_op.add_column(sa.Column('rejected_at', sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(
            sa.Column('rejected_by', sa.Integer(), sa.ForeignKey('owner_users.id', ondelete='SET NULL'), nullable=True)
        )


def downgrade() -> None:
    with op.batch_alter_table('organizations', schema=None) as batch_op:
        batch_op.drop_column('rejected_by')
        batch_op.drop_column('rejected_at')
        batch_op.drop_column('rejection_reason')
