"""Add lead stages behavior, stage history, tags, and remarks

Revision ID: 0015_lead_stages_tags_remarks
Revises: 0014_campaign_custom_fields
Create Date: 2026-10-22 17:00:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.engine.reflection import Inspector

revision: str = '0015_lead_stages_tags_remarks'
down_revision: Union[str, None] = '0014_campaign_custom_fields'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = set(inspector.get_table_names())

    # 1. Alter crm_lead_stages
    if 'crm_lead_stages' in tables:
        stage_cols = {col['name'] for col in inspector.get_columns('crm_lead_stages')}
        if 'sort_order' not in stage_cols:
            op.add_column('crm_lead_stages', sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'))
            if 'order_index' in stage_cols:
                op.execute("UPDATE crm_lead_stages SET sort_order = order_index")
        if 'behavior' not in stage_cols:
            op.add_column('crm_lead_stages', sa.Column('behavior', sa.String(50), nullable=False, server_default='none'))
        if 'requires_remark' not in stage_cols:
            op.add_column('crm_lead_stages', sa.Column('requires_remark', sa.Boolean(), nullable=False, server_default='0'))
        if 'is_active' not in stage_cols:
            op.add_column('crm_lead_stages', sa.Column('is_active', sa.Boolean(), nullable=False, server_default='1'))
        if 'created_by' not in stage_cols:
            op.add_column('crm_lead_stages', sa.Column('created_by', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True))

    # 2. Alter crm_leads
    if 'crm_leads' in tables:
        lead_cols = {col['name'] for col in inspector.get_columns('crm_leads')}
        if 'stage_changed_at' not in lead_cols:
            op.add_column('crm_leads', sa.Column('stage_changed_at', sa.DateTime(timezone=True), nullable=True))
        if 'stage_changed_by' not in lead_cols:
            op.add_column('crm_leads', sa.Column('stage_changed_by', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True))
        if 'dialer_blocked' not in lead_cols:
            op.add_column('crm_leads', sa.Column('dialer_blocked', sa.Boolean(), nullable=False, server_default='0'))
            op.create_index('ix_crm_leads_dialer_blocked', 'crm_leads', ['dialer_blocked'], unique=False)

    # 3. Create crm_lead_stage_history
    if 'crm_lead_stage_history' not in tables:
        op.create_table(
            'crm_lead_stage_history',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('lead_id', sa.Integer(), sa.ForeignKey('crm_leads.id', ondelete='CASCADE'), nullable=False),
            sa.Column('from_stage_id', sa.Integer(), sa.ForeignKey('crm_lead_stages.id', ondelete='SET NULL'), nullable=True),
            sa.Column('to_stage_id', sa.Integer(), sa.ForeignKey('crm_lead_stages.id', ondelete='SET NULL'), nullable=True),
            sa.Column('changed_by', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
            sa.Column('changed_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column('remark', sa.Text(), nullable=True),
            sa.Column('callback_at', sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index('ix_crm_lead_stage_history_lead_id', 'crm_lead_stage_history', ['lead_id'], unique=False)
        op.create_index('ix_crm_lead_stage_history_from_stage_id', 'crm_lead_stage_history', ['from_stage_id'], unique=False)
        op.create_index('ix_crm_lead_stage_history_to_stage_id', 'crm_lead_stage_history', ['to_stage_id'], unique=False)
        op.create_index('ix_crm_lead_stage_history_changed_by', 'crm_lead_stage_history', ['changed_by'], unique=False)
        op.create_index('ix_crm_lead_stage_history_changed_at', 'crm_lead_stage_history', ['changed_at'], unique=False)

    # 4. Create crm_lead_tags
    if 'crm_lead_tags' not in tables:
        op.create_table(
            'crm_lead_tags',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('name', sa.String(100), nullable=False),
            sa.Column('color', sa.String(7), nullable=False, server_default='#64748B'),
            sa.Column('is_archived', sa.Boolean(), nullable=False, server_default='0'),
            sa.Column('created_by', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.UniqueConstraint('name', name='uq_crm_lead_tags_name'),
        )
        op.create_index('ix_crm_lead_tags_name', 'crm_lead_tags', ['name'], unique=False)
        op.create_index('ix_crm_lead_tags_is_archived', 'crm_lead_tags', ['is_archived'], unique=False)

    # 5. Create crm_lead_tag_links
    if 'crm_lead_tag_links' not in tables:
        op.create_table(
            'crm_lead_tag_links',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('lead_id', sa.Integer(), sa.ForeignKey('crm_leads.id', ondelete='CASCADE'), nullable=False),
            sa.Column('tag_id', sa.Integer(), sa.ForeignKey('crm_lead_tags.id', ondelete='CASCADE'), nullable=False),
            sa.Column('added_by', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
            sa.Column('added_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.UniqueConstraint('lead_id', 'tag_id', name='uq_crm_lead_tag_link'),
        )
        op.create_index('ix_crm_lead_tag_links_lead_id', 'crm_lead_tag_links', ['lead_id'], unique=False)
        op.create_index('ix_crm_lead_tag_links_tag_id', 'crm_lead_tag_links', ['tag_id'], unique=False)

    # 6. Create crm_lead_remarks
    if 'crm_lead_remarks' not in tables:
        op.create_table(
            'crm_lead_remarks',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('lead_id', sa.Integer(), sa.ForeignKey('crm_leads.id', ondelete='CASCADE'), nullable=False),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
            sa.Column('remark', sa.Text(), nullable=False),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        )
        op.create_index('ix_crm_lead_remarks_lead_id', 'crm_lead_remarks', ['lead_id'], unique=False)
        op.create_index('ix_crm_lead_remarks_user_id', 'crm_lead_remarks', ['user_id'], unique=False)
        op.create_index('ix_crm_lead_remarks_created_at', 'crm_lead_remarks', ['created_at'], unique=False)


def downgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = set(inspector.get_table_names())

    if 'crm_lead_remarks' in tables:
        op.drop_table('crm_lead_remarks')

    if 'crm_lead_tag_links' in tables:
        op.drop_table('crm_lead_tag_links')

    if 'crm_lead_tags' in tables:
        op.drop_table('crm_lead_tags')

    if 'crm_lead_stage_history' in tables:
        op.drop_table('crm_lead_stage_history')

    if 'crm_leads' in tables:
        lead_cols = {col['name'] for col in inspector.get_columns('crm_leads')}
        if 'dialer_blocked' in lead_cols:
            op.drop_column('crm_leads', 'dialer_blocked')
        if 'stage_changed_by' in lead_cols:
            op.drop_column('crm_leads', 'stage_changed_by')
        if 'stage_changed_at' in lead_cols:
            op.drop_column('crm_leads', 'stage_changed_at')

    if 'crm_lead_stages' in tables:
        stage_cols = {col['name'] for col in inspector.get_columns('crm_lead_stages')}
        if 'created_by' in stage_cols:
            op.drop_column('crm_lead_stages', 'created_by')
        if 'is_active' in stage_cols:
            op.drop_column('crm_lead_stages', 'is_active')
        if 'requires_remark' in stage_cols:
            op.drop_column('crm_lead_stages', 'requires_remark')
        if 'behavior' in stage_cols:
            op.drop_column('crm_lead_stages', 'behavior')
        if 'sort_order' in stage_cols:
            op.drop_column('crm_lead_stages', 'sort_order')
