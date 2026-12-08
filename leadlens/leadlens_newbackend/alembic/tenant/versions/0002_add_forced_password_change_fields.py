"""Add forced password change fields to users

Revision ID: 0002_forced_pwd_change
Revises: 0001_initial_tenant
Create Date: 2026-09-30 11:35:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '0002_forced_pwd_change'
down_revision: Union[str, None] = '0001_initial_tenant'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'users',
        sa.Column('must_change_password', sa.Boolean(), server_default='1', nullable=False)
    )
    op.add_column(
        'users',
        sa.Column('password_changed_at', sa.DateTime(timezone=True), nullable=True)
    )
    op.add_column(
        'users',
        sa.Column('credential_expires_at', sa.DateTime(timezone=True), nullable=True)
    )


def downgrade() -> None:
    op.drop_column('users', 'credential_expires_at')
    op.drop_column('users', 'password_changed_at')
    op.drop_column('users', 'must_change_password')
