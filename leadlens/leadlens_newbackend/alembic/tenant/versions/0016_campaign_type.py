"""Add campaign_type to crm_campaigns

Revision ID: 0016_campaign_type
Revises: 0015_lead_stages_tags_remarks
Create Date: 2026-10-23 11:15:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.engine.reflection import Inspector

revision: str = '0016_campaign_type'
down_revision: Union[str, None] = '0015_lead_stages_tags_remarks'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = set(inspector.get_table_names())

    if 'crm_campaigns' in tables:
        cols = {c['name'] for c in inspector.get_columns('crm_campaigns')}
        if 'campaign_type' not in cols:
            op.add_column(
                'crm_campaigns',
                sa.Column(
                    'campaign_type',
                    sa.String(length=50),
                    nullable=False,
                    server_default='autodialer',
                ),
            )
            op.create_index(
                'ix_crm_campaigns_campaign_type',
                'crm_campaigns',
                ['campaign_type'],
            )


def downgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = set(inspector.get_table_names())

    if 'crm_campaigns' in tables:
        cols = {c['name'] for c in inspector.get_columns('crm_campaigns')}
        indexes = {i['name'] for i in inspector.get_indexes('crm_campaigns')}
        if 'ix_crm_campaigns_campaign_type' in indexes:
            op.drop_index('ix_crm_campaigns_campaign_type', table_name='crm_campaigns')
        if 'campaign_type' in cols:
            op.drop_column('crm_campaigns', 'campaign_type')
