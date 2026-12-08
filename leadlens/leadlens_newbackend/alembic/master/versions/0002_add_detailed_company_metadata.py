"""Add detailed company metadata and registered address fields to Master DB

Revision ID: 0002_company_metadata
Revises: 0001_initial_master
Create Date: 2026-09-30 14:40:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '0002_company_metadata'
down_revision: Union[str, None] = '0001_initial_master'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Add fields to registration_requests
    for table_name in ['registration_requests', 'organizations']:
        op.add_column(table_name, sa.Column('legal_name', sa.String(length=255), nullable=True))
        op.add_column(table_name, sa.Column('business_type', sa.String(length=100), nullable=True))
        op.add_column(table_name, sa.Column('industry', sa.String(length=100), nullable=True))
        op.add_column(table_name, sa.Column('cin', sa.String(length=50), nullable=True))
        op.add_column(table_name, sa.Column('pan', sa.String(length=50), nullable=True))
        op.add_column(table_name, sa.Column('website', sa.String(length=255), nullable=True))
        op.add_column(table_name, sa.Column('address_line_1', sa.String(length=255), nullable=True))
        op.add_column(table_name, sa.Column('address_line_2', sa.String(length=255), nullable=True))
        op.add_column(table_name, sa.Column('city', sa.String(length=100), nullable=True))
        op.add_column(table_name, sa.Column('state', sa.String(length=100), nullable=True))
        op.add_column(table_name, sa.Column('pincode', sa.String(length=20), nullable=True))
        op.add_column(table_name, sa.Column('country', sa.String(length=100), nullable=True))


def downgrade() -> None:
    for table_name in ['registration_requests', 'organizations']:
        for col_name in ['country', 'pincode', 'state', 'city', 'address_line_2', 'address_line_1', 'website', 'pan', 'cin', 'industry', 'business_type', 'legal_name']:
            op.drop_column(table_name, col_name)
