"""Add campaign custom fields and lead custom_data

Revision ID: 0014_campaign_custom_fields
Revises: 0013_calling_analytics_indexes
Create Date: 2026-10-21 16:20:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.engine.reflection import Inspector

revision: str = '0014_campaign_custom_fields'
down_revision: Union[str, None] = '0013_calling_analytics_indexes'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = set(inspector.get_table_names())

    # 1. Add custom_data to crm_leads if missing
    if 'crm_leads' in tables:
        columns = {col['name'] for col in inspector.get_columns('crm_leads')}
        if 'custom_data' not in columns:
            op.add_column(
                'crm_leads',
                sa.Column('custom_data', sa.JSON(), nullable=False, server_default='{}'),
            )

    # 2. Create crm_campaign_fields if missing
    if 'crm_campaign_fields' not in tables:
        op.create_table(
            'crm_campaign_fields',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('campaign_id', sa.Integer(), sa.ForeignKey('crm_campaigns.id', ondelete='CASCADE'), nullable=False),
            sa.Column('field_key', sa.String(100), nullable=False),
            sa.Column('label', sa.String(255), nullable=False),
            sa.Column('field_type', sa.String(50), nullable=False, server_default='text'),
            sa.Column('is_required', sa.Boolean(), nullable=False, server_default='0'),
            sa.Column('is_visible_to_agent', sa.Boolean(), nullable=False, server_default='1'),
            sa.Column('display_order', sa.Integer(), nullable=False, server_default='0'),
            sa.Column('options', sa.JSON(), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.UniqueConstraint('campaign_id', 'field_key', name='uq_campaign_field_key'),
        )
        op.create_index('ix_crm_campaign_fields_campaign_id', 'crm_campaign_fields', ['campaign_id'], unique=False)

    # 3. Create crm_campaign_field_templates if missing
    if 'crm_campaign_field_templates' not in tables:
        op.create_table(
            'crm_campaign_field_templates',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('name', sa.String(255), nullable=False),
            sa.Column('category', sa.String(100), nullable=True),
            sa.Column('fields_schema', sa.JSON(), nullable=False),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        )


def downgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = set(inspector.get_table_names())

    if 'crm_campaign_field_templates' in tables:
        op.drop_table('crm_campaign_field_templates')

    if 'crm_campaign_fields' in tables:
        op.drop_table('crm_campaign_fields')

    if 'crm_leads' in tables:
        columns = {col['name'] for col in inspector.get_columns('crm_leads')}
        if 'custom_data' in columns:
            op.drop_column('crm_leads', 'custom_data')
