"""Add hierarchy and permissions tables

Revision ID: 0003_hierarchy_permissions
Revises: 0002_forced_pwd_change
Create Date: 2026-09-30 16:20:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '0003_hierarchy_permissions'
down_revision: Union[str, None] = '0002_forced_pwd_change'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. permissions table
    op.create_table(
        'permissions',
        sa.Column('key', sa.String(length=100), nullable=False),
        sa.Column('description', sa.String(length=255), nullable=False),
        sa.PrimaryKeyConstraint('key')
    )

    # 2. designations table
    op.create_table(
        'designations',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('title', sa.String(length=255), nullable=False),
        sa.Column('level', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('is_system', sa.Boolean(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )

    # 3. designation_permissions table
    op.create_table(
        'designation_permissions',
        sa.Column('designation_id', sa.Integer(), nullable=False),
        sa.Column('permission_key', sa.String(length=100), nullable=False),
        sa.Column('scope', sa.Enum('OWN', 'TEAM', 'ALL', name='permissionscope'), nullable=False),
        sa.ForeignKeyConstraint(['designation_id'], ['designations.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['permission_key'], ['permissions.key'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('designation_id', 'permission_key')
    )

    # 4. Add designation_id & reports_to_user_id to users table
    op.add_column('users', sa.Column('designation_id', sa.Integer(), sa.ForeignKey('designations.id'), nullable=True))
    op.add_column('users', sa.Column('reports_to_user_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=True))


def downgrade() -> None:
    op.drop_column('users', 'reports_to_user_id')
    op.drop_column('users', 'designation_id')
    op.drop_table('designation_permissions')
    op.drop_table('designations')
    op.drop_table('permissions')
