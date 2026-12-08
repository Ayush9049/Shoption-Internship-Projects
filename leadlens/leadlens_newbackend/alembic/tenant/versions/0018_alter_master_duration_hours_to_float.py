"""Alter master_duration_hours to float (Double Precision) in users table

Revision ID: 0018_alter_master_duration_hours_to_float
Revises: 0017_add_master_duration_hours_to_users
Create Date: 2026-11-14 17:35:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.engine.reflection import Inspector

revision: str = '0018_alter_master_duration_hours_to_float'
down_revision: Union[str, None] = '0017_add_master_duration_hours_to_users'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = set(inspector.get_table_names())

    if 'users' in tables:
        cols = {c['name']: c for c in inspector.get_columns('users')}
        if 'master_duration_hours' in cols:
            op.alter_column(
                'users',
                'master_duration_hours',
                type_=sa.Float(),
                postgresql_using='master_duration_hours::double precision',
                existing_type=sa.Integer(),
                existing_nullable=True,
                existing_server_default='0',
            )
        else:
            op.add_column(
                'users',
                sa.Column(
                    'master_duration_hours',
                    sa.Float(),
                    nullable=True,
                    server_default='0',
                ),
            )


def downgrade() -> None:
    conn = op.get_bind()
    inspector = Inspector.from_engine(conn)
    tables = set(inspector.get_table_names())

    if 'users' in tables:
        cols = {c['name']: c for c in inspector.get_columns('users')}
        if 'master_duration_hours' in cols:
            op.alter_column(
                'users',
                'master_duration_hours',
                type_=sa.Integer(),
                postgresql_using='round(master_duration_hours)::integer',
                existing_type=sa.Float(),
                existing_nullable=True,
                existing_server_default='0',
            )

