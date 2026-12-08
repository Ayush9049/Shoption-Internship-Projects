"""Add master_duration_hours to users table in Tenant DB

Revision ID: 0017_add_master_duration_hours_to_users
Revises: 0016_campaign_type
Create Date: 2026-10-24 17:42:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.engine.reflection import Inspector

revision: str = '0017_add_master_duration_hours_to_users'
down_revision: Union[str, None] = '0016_campaign_type'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = set(inspector.get_table_names())

    if 'users' in tables:
        cols = {c['name'] for c in inspector.get_columns('users')}
        if 'master_duration_hours' not in cols:
            op.add_column(
                'users',
                sa.Column(
                    'master_duration_hours',
                    sa.Integer(),
                    nullable=True,
                    server_default='0',
                ),
            )


def downgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = set(inspector.get_table_names())

    if 'users' in tables:
        cols = {c['name'] for c in inspector.get_columns('users')}
        if 'master_duration_hours' in cols:
            op.drop_column('users', 'master_duration_hours')
