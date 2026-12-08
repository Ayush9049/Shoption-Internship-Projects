"""Add employee directory and details performance indexes

Revision ID: 0012_employee_insights_indexes
Revises: 0011_add_call_time_source
Create Date: 2026-10-18 19:30:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.engine.reflection import Inspector

revision: str = '0012_employee_insights_indexes'
down_revision: Union[str, None] = '0011_add_call_time_source'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = set(inspector.get_table_names())

    # 1. call_logs indexes
    if 'call_logs' in tables:
        cl_indexes = {ix['name'] for ix in inspector.get_indexes('call_logs')}
        if 'ix_call_logs_user_id_call_timestamp' not in cl_indexes:
            op.create_index('ix_call_logs_user_id_call_timestamp', 'call_logs', ['user_id', 'call_timestamp'], unique=False)
        if 'ix_call_logs_user_status_call_timestamp' not in cl_indexes:
            op.create_index('ix_call_logs_user_status_call_timestamp', 'call_logs', ['user_id', 'status', 'call_timestamp'], unique=False)
        if 'ix_call_logs_phone_number_call_timestamp' not in cl_indexes:
            op.create_index('ix_call_logs_phone_number_call_timestamp', 'call_logs', ['phone_number', 'call_timestamp'], unique=False)

    # 2. crm_call_logs (DialerCallLog) system_call_id index
    if 'crm_call_logs' in tables:
        ccl_indexes = {ix['name'] for ix in inspector.get_indexes('crm_call_logs')}
        if 'ix_crm_call_logs_system_call_id' not in ccl_indexes:
            op.create_index('ix_crm_call_logs_system_call_id', 'crm_call_logs', ['system_call_id'], unique=False)

    # 3. crm_leads phone index
    if 'crm_leads' in tables:
        lead_indexes = {ix['name'] for ix in inspector.get_indexes('crm_leads')}
        if 'ix_crm_leads_phone' not in lead_indexes:
            op.create_index('ix_crm_leads_phone', 'crm_leads', ['phone'], unique=False)

    # 4. users (status, plan_id) composite index
    if 'users' in tables:
        user_indexes = {ix['name'] for ix in inspector.get_indexes('users')}
        if 'ix_users_status_plan_id' not in user_indexes:
            op.create_index('ix_users_status_plan_id', 'users', ['status', 'plan_id'], unique=False)


def downgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = set(inspector.get_table_names())

    if 'users' in tables:
        user_indexes = {ix['name'] for ix in inspector.get_indexes('users')}
        if 'ix_users_status_plan_id' in user_indexes:
            op.drop_index('ix_users_status_plan_id', table_name='users')

    if 'crm_leads' in tables:
        lead_indexes = {ix['name'] for ix in inspector.get_indexes('crm_leads')}
        if 'ix_crm_leads_phone' in lead_indexes:
            op.drop_index('ix_crm_leads_phone', table_name='crm_leads')

    if 'crm_call_logs' in tables:
        ccl_indexes = {ix['name'] for ix in inspector.get_indexes('crm_call_logs')}
        if 'ix_crm_call_logs_system_call_id' in ccl_indexes:
            op.drop_index('ix_crm_call_logs_system_call_id', table_name='crm_call_logs')

    if 'call_logs' in tables:
        cl_indexes = {ix['name'] for ix in inspector.get_indexes('call_logs')}
        if 'ix_call_logs_user_status_call_timestamp' in cl_indexes:
            op.drop_index('ix_call_logs_user_status_call_timestamp', table_name='call_logs')
        if 'ix_call_logs_phone_number_call_timestamp' in cl_indexes:
            op.drop_index('ix_call_logs_phone_number_call_timestamp', table_name='call_logs')
        if 'ix_call_logs_user_id_call_timestamp' in cl_indexes:
            op.drop_index('ix_call_logs_user_id_call_timestamp', table_name='call_logs')
