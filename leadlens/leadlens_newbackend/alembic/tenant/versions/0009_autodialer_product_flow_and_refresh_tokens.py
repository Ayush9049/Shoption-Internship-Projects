"""Add refresh_tokens table, pause and heartbeat tracking, dual call log fields, and autodialer settings

Revision ID: 0009_autodialer_product_flow_and_refresh_tokens
Revises: 0008_autodialer_enterprise_fields
Create Date: 2026-10-15 15:40:00

"""
from typing import Sequence, Union
import json
from alembic import op
import sqlalchemy as sa
from sqlalchemy.engine.reflection import Inspector

revision: str = '0009_autodialer_product_flow_and_refresh_tokens'
down_revision: Union[str, None] = '0008_autodialer_enterprise_fields'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = inspector.get_table_names()

    # 1. Create refresh_tokens table if not exists
    if 'refresh_tokens' not in tables:
        op.create_table(
            'refresh_tokens',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
            sa.Column('token_hash', sa.String(length=64), nullable=False),
            sa.Column('device_label', sa.String(length=100), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
            sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
            sa.Column('last_used_at', sa.DateTime(timezone=True), nullable=True),
            sa.Column('revoked_at', sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index('ix_refresh_tokens_user_id', 'refresh_tokens', ['user_id'], unique=False)
        op.create_index('ix_refresh_tokens_token_hash', 'refresh_tokens', ['token_hash'], unique=True)

    # 2. Update crm_dialer_sessions table
    if 'crm_dialer_sessions' in tables:
        cols = [c['name'] for c in inspector.get_columns('crm_dialer_sessions')]
        if 'total_paused_seconds' not in cols:
            op.add_column('crm_dialer_sessions', sa.Column('total_paused_seconds', sa.Integer(), server_default='0', nullable=False))
        if 'pause_count' not in cols:
            op.add_column('crm_dialer_sessions', sa.Column('pause_count', sa.Integer(), server_default='0', nullable=False))
        if 'pause_reason' not in cols:
            op.add_column('crm_dialer_sessions', sa.Column('pause_reason', sa.String(length=100), nullable=True))
        if 'pause_notes' not in cols:
            op.add_column('crm_dialer_sessions', sa.Column('pause_notes', sa.Text(), nullable=True))
        if 'last_heartbeat_at' not in cols:
            op.add_column('crm_dialer_sessions', sa.Column('last_heartbeat_at', sa.DateTime(timezone=True), nullable=True))
        if 'last_device_info' not in cols:
            op.add_column('crm_dialer_sessions', sa.Column('last_device_info', sa.JSON(), nullable=True))

    # 3. Update crm_dialer_session_events table
    if 'crm_dialer_session_events' in tables:
        cols = [c['name'] for c in inspector.get_columns('crm_dialer_session_events')]
        if 'duration_seconds' not in cols:
            op.add_column('crm_dialer_session_events', sa.Column('duration_seconds', sa.Integer(), nullable=True))

    # 4. Update crm_call_logs table
    if 'crm_call_logs' in tables:
        cols = [c['name'] for c in inspector.get_columns('crm_call_logs')]
        if 'system_call_id' not in cols:
            op.add_column('crm_call_logs', sa.Column('system_call_id', sa.String(length=255), nullable=True))
            op.create_index('ix_crm_call_logs_system_call_id', 'crm_call_logs', ['system_call_id'], unique=True)
        if 'disposition_pending' not in cols:
            op.add_column('crm_call_logs', sa.Column('disposition_pending', sa.Boolean(), server_default=sa.text('false'), nullable=False))
            op.create_index('ix_crm_call_logs_disposition_pending', 'crm_call_logs', ['disposition_pending'], unique=False)
        if 'disposition_set_at' not in cols:
            op.add_column('crm_call_logs', sa.Column('disposition_set_at', sa.DateTime(timezone=True), nullable=True))
        if 'outcome_source' not in cols:
            op.add_column('crm_call_logs', sa.Column('outcome_source', sa.String(length=50), nullable=True))
        if 'outcome_confidence' not in cols:
            op.add_column('crm_call_logs', sa.Column('outcome_confidence', sa.String(length=50), nullable=True))
        if 'ring_seconds' not in cols:
            op.add_column('crm_call_logs', sa.Column('ring_seconds', sa.Integer(), nullable=True))
        if 'operator_name' not in cols:
            op.add_column('crm_call_logs', sa.Column('operator_name', sa.String(length=100), nullable=True))
        if 'signals_json' not in cols:
            op.add_column('crm_call_logs', sa.Column('signals_json', sa.JSON(), nullable=True))
        if 'recording_url' not in cols:
            op.add_column('crm_call_logs', sa.Column('recording_url', sa.String(length=500), nullable=True))

        indexes = [idx['name'] for idx in inspector.get_indexes('crm_call_logs')]
        if 'ix_crm_call_logs_user_disp_pending' not in indexes:
            op.create_index('ix_crm_call_logs_user_disp_pending', 'crm_call_logs', ['user_id', 'disposition_pending'], unique=False)

    # 5. Update call_logs table
    if 'call_logs' in tables:
        cols = [c['name'] for c in inspector.get_columns('call_logs')]
        if 'call_source' not in cols:
            op.add_column('call_logs', sa.Column('call_source', sa.String(length=50), server_default='manual', nullable=False))
            op.create_index('ix_call_logs_call_source', 'call_logs', ['call_source'], unique=False)
        if 'campaign_id' not in cols:
            op.add_column('call_logs', sa.Column('campaign_id', sa.Integer(), nullable=True))
            op.create_index('ix_call_logs_campaign_id', 'call_logs', ['campaign_id'], unique=False)
        if 'lead_id' not in cols:
            op.add_column('call_logs', sa.Column('lead_id', sa.Integer(), nullable=True))
            op.create_index('ix_call_logs_lead_id', 'call_logs', ['lead_id'], unique=False)
        if 'dialer_session_id' not in cols:
            op.add_column('call_logs', sa.Column('dialer_session_id', sa.Integer(), nullable=True))
            op.create_index('ix_call_logs_dialer_session_id', 'call_logs', ['dialer_session_id'], unique=False)
        if 'not_connected_reason' not in cols:
            op.add_column('call_logs', sa.Column('not_connected_reason', sa.String(length=100), nullable=True))
        if 'ring_seconds' not in cols:
            op.add_column('call_logs', sa.Column('ring_seconds', sa.Integer(), nullable=True))
        if 'outcome_confidence' not in cols:
            op.add_column('call_logs', sa.Column('outcome_confidence', sa.String(length=50), nullable=True))

        # Backfill call_source to 'manual' for any NULL rows
        conn.execute(sa.text("UPDATE call_logs SET call_source = 'manual' WHERE call_source IS NULL"))

    # 6. Backfill upload_recordings permission
    if 'permissions' in tables:
        existing_perms = conn.execute(sa.text("SELECT key FROM permissions")).fetchall()
        existing_keys = {row[0] for row in existing_perms}
        if "upload_recordings" not in existing_keys:
            conn.execute(
                sa.text("INSERT INTO permissions (key, description) VALUES (:k, :d)"),
                {"k": "upload_recordings", "d": "Upload call recordings from a registered device"}
            )

    # 7. Seed master / client settings
    if 'client_settings' in tables:
        existing_settings = conn.execute(sa.text("SELECT key FROM client_settings")).fetchall()
        existing_keys = {row[0] for row in existing_settings}
        new_settings = [
            ("heartbeat_interval_seconds", "20", "Heartbeat polling interval in seconds for extension", "autodialer"),
            ("not_placed_backoff_seconds", "30", "Wait seconds backoff before retrying when a call is not placed", "autodialer"),
            (
                "call_outcome_rules",
                json.dumps({
                    "default": {
                        "not_answered_min_ring_seconds": 25,
                        "busy_max_ring_seconds": 4,
                        "switched_off_min_ring_seconds": 5,
                        "switched_off_max_ring_seconds": 24,
                    },
                    "operators": {},
                }),
                "Rules for classifying not connected calls",
                "autodialer",
            ),
        ]
        for k, v, d, c in new_settings:
            if k not in existing_keys:
                conn.execute(
                    sa.text("INSERT INTO client_settings (key, value, description, category) VALUES (:k, :v, :d, :c)"),
                    {"k": k, "v": v, "d": d, "c": c}
                )


def downgrade() -> None:
    pass
