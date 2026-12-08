"""Add audit_logs table and performance tracking indexes on call_logs

Revision ID: 0010_tracking_indexes_and_audit_logs
Revises: 0009_autodialer_product_flow_and_refresh_tokens
Create Date: 2026-10-17 10:45:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.engine.reflection import Inspector

revision: str = '0010_tracking_indexes_and_audit_logs'
down_revision: Union[str, None] = '0009_autodialer_product_flow_and_refresh_tokens'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = inspector.get_table_names()

    # 1. Create audit_logs table if not exists
    if 'audit_logs' not in tables:
        op.create_table(
            'audit_logs',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
            sa.Column('action', sa.String(length=100), nullable=False),
            sa.Column('details', sa.JSON(), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index('ix_audit_logs_user_id', 'audit_logs', ['user_id'], unique=False)
        op.create_index('ix_audit_logs_action', 'audit_logs', ['action'], unique=False)

    # 2. Ensure call_logs performance tracking indexes exist
    if 'call_logs' in tables:
        existing_indexes = {ix['name'] for ix in inspector.get_indexes('call_logs')}
        if 'ix_call_logs_call_timestamp' not in existing_indexes:
            op.create_index('ix_call_logs_call_timestamp', 'call_logs', ['call_timestamp'], unique=False)
        if 'ix_call_logs_user_id_call_timestamp' not in existing_indexes:
            op.create_index('ix_call_logs_user_id_call_timestamp', 'call_logs', ['user_id', 'call_timestamp'], unique=False)
        if 'ix_call_logs_phone_number_call_timestamp' not in existing_indexes:
            op.create_index('ix_call_logs_phone_number_call_timestamp', 'call_logs', ['phone_number', 'call_timestamp'], unique=False)


def downgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = inspector.get_table_names()

    if 'audit_logs' in tables:
        op.drop_index('ix_audit_logs_action', table_name='audit_logs')
        op.drop_index('ix_audit_logs_user_id', table_name='audit_logs')
        op.drop_table('audit_logs')
