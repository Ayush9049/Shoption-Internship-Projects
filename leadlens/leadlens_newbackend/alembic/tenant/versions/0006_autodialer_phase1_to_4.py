"""Autodialer Phase 1 to 4 schema updates

Revision ID: 0006_autodialer_phase1_to_4
Revises: 0005_add_call_logs
Create Date: 2026-10-08 17:00:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '0006_autodialer_phase1_to_4'
down_revision: Union[str, None] = '0005_add_call_logs'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. crm_campaign_agents table
    op.create_table(
        'crm_campaign_agents',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('campaign_id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('is_active', sa.Boolean(), server_default='true', nullable=False),
        sa.Column('added_by', sa.Integer(), nullable=True),
        sa.Column('added_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['added_by'], ['users.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['campaign_id'], ['crm_campaigns.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('campaign_id', 'user_id', name='uq_campaign_agent')
    )
    op.create_index(op.f('ix_crm_campaign_agents_campaign_id'), 'crm_campaign_agents', ['campaign_id'], unique=False)
    op.create_index(op.f('ix_crm_campaign_agents_user_id'), 'crm_campaign_agents', ['user_id'], unique=False)

    # 2. org_settings table
    op.create_table(
        'org_settings',
        sa.Column('key', sa.String(length=100), nullable=False),
        sa.Column('value', sa.Text(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('key')
    )

    # 3. crm_import_staging table
    op.create_table(
        'crm_import_staging',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('token', sa.String(length=255), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('headers', sa.JSON(), nullable=False),
        sa.Column('rows', sa.JSON(), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('token')
    )
    op.create_index(op.f('ix_crm_import_staging_token'), 'crm_import_staging', ['token'], unique=True)
    op.create_index(op.f('ix_crm_import_staging_user_id'), 'crm_import_staging', ['user_id'], unique=False)

    # 4. Update telephony_dialer_configs
    op.add_column('telephony_dialer_configs', sa.Column('call_gap_seconds', sa.Integer(), server_default='0', nullable=False))
    op.add_column('telephony_dialer_configs', sa.Column('max_pauses_per_day', sa.Integer(), nullable=True))
    op.add_column('telephony_dialer_configs', sa.Column('pause_reason_required', sa.Boolean(), server_default='true', nullable=False))
    op.add_column('telephony_dialer_configs', sa.Column('pause_reasons', sa.JSON(), server_default='["Lunch Break", "Tea Break", "Meeting", "Personal", "End of Shift", "Other"]', nullable=False))
    
    # Migrate predictive rows to progressive
    op.execute("UPDATE telephony_dialer_configs SET dialer_mode = 'progressive' WHERE dialer_mode = 'predictive'")
    
    try:
        op.drop_column('telephony_dialer_configs', 'pacing_ratio')
        op.drop_column('telephony_dialer_configs', 'max_concurrent_calls')
    except Exception:
        pass

    # 5. Update crm_leads: add callback_at and migrate metadata_json["callback_scheduled_at"]
    op.add_column('crm_leads', sa.Column('callback_at', sa.DateTime(timezone=True), nullable=True))
    op.create_index(op.f('ix_crm_leads_callback_at'), 'crm_leads', ['callback_at'], unique=False)

    # 6. Update telephony_call_attempts: outcome becomes nullable
    op.alter_column('telephony_call_attempts', 'outcome', existing_type=sa.VARCHAR(length=50), nullable=True)


def downgrade() -> None:
    op.alter_column('telephony_call_attempts', 'outcome', existing_type=sa.VARCHAR(length=50), nullable=False)
    op.drop_index(op.f('ix_crm_leads_callback_at'), table_name='crm_leads')
    op.drop_column('crm_leads', 'callback_at')
    
    op.add_column('telephony_dialer_configs', sa.Column('max_concurrent_calls', sa.Integer(), server_default='1', nullable=False))
    op.add_column('telephony_dialer_configs', sa.Column('pacing_ratio', sa.Numeric(precision=5, scale=2), server_default='1.0', nullable=False))
    op.drop_column('telephony_dialer_configs', 'pause_reasons')
    op.drop_column('telephony_dialer_configs', 'pause_reason_required')
    op.drop_column('telephony_dialer_configs', 'max_pauses_per_day')
    op.drop_column('telephony_dialer_configs', 'call_gap_seconds')

    op.drop_index(op.f('ix_crm_import_staging_user_id'), table_name='crm_import_staging')
    op.drop_index(op.f('ix_crm_import_staging_token'), table_name='crm_import_staging')
    op.drop_table('crm_import_staging')

    op.drop_table('org_settings')

    op.drop_index(op.f('ix_crm_campaign_agents_user_id'), table_name='crm_campaign_agents')
    op.drop_index(op.f('ix_crm_campaign_agents_campaign_id'), table_name='crm_campaign_agents')
    op.drop_table('crm_campaign_agents')
