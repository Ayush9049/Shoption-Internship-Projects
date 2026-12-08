"""Add call_time_source column to call_logs table

Revision ID: 0011_add_call_time_source
Revises: 0010_tracking_indexes_and_audit_logs
Create Date: 2026-10-17 11:45:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.engine.reflection import Inspector

revision: str = '0011_add_call_time_source'
down_revision: Union[str, None] = '0010_tracking_indexes_and_audit_logs'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = inspector.get_table_names()

    if 'call_logs' in tables:
        columns = {c['name'] for c in inspector.get_columns('call_logs')}
        if 'call_time_source' not in columns:
            op.add_column(
                'call_logs',
                sa.Column('call_time_source', sa.String(length=50), nullable=False, server_default='client_naive')
            )
            op.create_index('ix_call_logs_call_time_source', 'call_logs', ['call_time_source'], unique=False)


def downgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = inspector.get_table_names()

    if 'call_logs' in tables:
        columns = {c['name'] for c in inspector.get_columns('call_logs')}
        if 'call_time_source' in columns:
            op.drop_index('ix_call_logs_call_time_source', table_name='call_logs')
            op.drop_column('call_logs', 'call_time_source')
