"""Add autodialer enterprise fields to crm_call_logs and crm_dialer_session_events, plus backfills

Revision ID: 0008_autodialer_enterprise_fields
Revises: 0007_call_logs_indexes
Create Date: 2026-10-14 15:30:00

"""
from typing import Sequence, Union
import json
from alembic import op
import sqlalchemy as sa
from sqlalchemy.engine.reflection import Inspector

revision: str = '0008_autodialer_enterprise_fields'
down_revision: Union[str, None] = '0007_call_logs_indexes'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = inspector.get_table_names()

    # 1. Update crm_call_logs table
    if 'crm_call_logs' in tables:
        columns = [c['name'] for c in inspector.get_columns('crm_call_logs')]
        if 'reservation_id' not in columns:
            op.add_column('crm_call_logs', sa.Column('reservation_id', sa.String(length=64), nullable=True))
            op.create_index('ix_crm_call_logs_reservation_id', 'crm_call_logs', ['reservation_id'], unique=False)
        if 'call_started_at' not in columns:
            op.add_column('crm_call_logs', sa.Column('call_started_at', sa.DateTime(timezone=True), nullable=True))
        if 'call_ended_at' not in columns:
            op.add_column('crm_call_logs', sa.Column('call_ended_at', sa.DateTime(timezone=True), nullable=True))
        if 'duration_source' not in columns:
            op.add_column('crm_call_logs', sa.Column('duration_source', sa.String(length=32), server_default='call_log', nullable=False))

    # 2. Update crm_dialer_session_events table
    if 'crm_dialer_session_events' in tables:
        columns = [c['name'] for c in inspector.get_columns('crm_dialer_session_events')]
        if 'notes' not in columns:
            op.add_column('crm_dialer_session_events', sa.Column('notes', sa.Text(), nullable=True))

    # 3. Backfill fixed permissions
    if 'permissions' in tables:
        existing_perms = conn.execute(sa.text("SELECT key FROM permissions")).fetchall()
        existing_keys = {row[0] for row in existing_perms}

        new_permissions = [
            ("manage_campaigns", "Create and manage campaigns"),
            ("view_leads", "View CRM leads and reports"),
            ("manage_autodialer_settings", "Configure autodialer master settings and user permissions"),
        ]
        for key, description in new_permissions:
            if key not in existing_keys:
                conn.execute(
                    sa.text("INSERT INTO permissions (key, description) VALUES (:k, :d)"),
                    {"k": key, "d": description}
                )

    # 4. Backfill master setting definitions for autodialer
    if 'master_setting_definitions' in tables:
        existing_settings = conn.execute(sa.text("SELECT key FROM master_setting_definitions")).fetchall()
        existing_keys = {row[0] for row in existing_settings}

        from datetime import datetime, timezone
        now_iso = datetime.now(timezone.utc).isoformat()

        new_definitions = [
            {
                "key": "retry_gap_minutes",
                "label": "Retry Gap Minutes",
                "category": "autodialer",
                "data_type": "integer",
                "default_value": json.dumps(60),
                "validation_rules": json.dumps({"min": 1, "max": 1440}),
                "description": "Default waiting interval in minutes before retrying unreachable or failed lead call attempts.",
            },
            {
                "key": "max_pauses_per_day",
                "label": "Max Pauses Per Day",
                "category": "autodialer",
                "data_type": "integer",
                "default_value": json.dumps(0),
                "validation_rules": json.dumps({"min": 0, "max": 100}),
                "description": "Maximum number of pause actions allowed per agent per calendar day (0 = unlimited).",
            },
            {
                "key": "pause_reasons",
                "label": "Allowed Pause Reasons",
                "category": "autodialer",
                "data_type": "json",
                "default_value": json.dumps(["Lunch Break", "Tea Break", "Meeting", "Phone or Network Problem", "Personal", "Other"]),
                "validation_rules": json.dumps({}),
                "description": "Predefined list of allowed pause reasons for dialer sessions.",
            },
            {
                "key": "stop_reasons",
                "label": "Allowed Stop Reasons",
                "category": "autodialer",
                "data_type": "json",
                "default_value": json.dumps(["End of Shift", "Phone or Network Problem", "Meeting", "Personal", "Other"]),
                "validation_rules": json.dumps({}),
                "description": "Predefined list of allowed stop reasons for dialer sessions.",
            },
        ]

        for defn in new_definitions:
            if defn["key"] not in existing_keys:
                conn.execute(
                    sa.text(
                        """
                        INSERT INTO master_setting_definitions (
                            key, label, category, data_type, default_value, validation_rules, description, is_active, created_at, updated_at
                        ) VALUES (
                            :key, :label, :category, :data_type, :default_value, :validation_rules, :description, :is_active, :created_at, :updated_at
                        )
                        """
                    ),
                    {
                        "key": defn["key"],
                        "label": defn["label"],
                        "category": defn["category"],
                        "data_type": defn["data_type"],
                        "default_value": defn["default_value"],
                        "validation_rules": defn["validation_rules"],
                        "description": defn["description"],
                        "is_active": True,
                        "created_at": now_iso,
                        "updated_at": now_iso,
                    }
                )


def downgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = inspector.get_table_names()

    if 'crm_dialer_session_events' in tables:
        columns = [c['name'] for c in inspector.get_columns('crm_dialer_session_events')]
        if 'notes' in columns:
            op.drop_column('crm_dialer_session_events', 'notes')

    if 'crm_call_logs' in tables:
        columns = [c['name'] for c in inspector.get_columns('crm_call_logs')]
        if 'reservation_id' in columns:
            op.drop_index('ix_crm_call_logs_reservation_id', table_name='crm_call_logs')
            op.drop_column('crm_call_logs', 'reservation_id')
        if 'duration_source' in columns:
            op.drop_column('crm_call_logs', 'duration_source')
        if 'call_ended_at' in columns:
            op.drop_column('crm_call_logs', 'call_ended_at')
        if 'call_started_at' in columns:
            op.drop_column('crm_call_logs', 'call_started_at')
