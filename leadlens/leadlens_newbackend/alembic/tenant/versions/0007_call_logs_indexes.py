"""Add performance indexes on call_logs table

Revision ID: 0007_call_logs_indexes
Revises: 0006_autodialer_phase1_to_4
Create Date: 2026-10-09 16:00:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '0007_call_logs_indexes'
down_revision: Union[str, None] = '0006_autodialer_phase1_to_4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_index('ix_call_logs_call_timestamp', 'call_logs', ['call_timestamp'], unique=False)
    op.create_index('ix_call_logs_user_id_call_timestamp', 'call_logs', ['user_id', 'call_timestamp'], unique=False)
    op.create_index('ix_call_logs_phone_number_call_timestamp', 'call_logs', ['phone_number', 'call_timestamp'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_call_logs_phone_number_call_timestamp', table_name='call_logs')
    op.drop_index('ix_call_logs_user_id_call_timestamp', table_name='call_logs')
    op.drop_index('ix_call_logs_call_timestamp', table_name='call_logs')
