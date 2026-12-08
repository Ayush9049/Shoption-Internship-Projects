"""Add carts and cart_items tables to master database

Revision ID: 0011_add_cart_tables
Revises: 0010_new_onboarding_payment_flow
Create Date: 2026-11-22 15:10:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = '0011_add_cart_tables'
down_revision: Union[str, None] = '0010_new_onboarding_payment_flow'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'carts',
        sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column('cart_token', sa.String(length=64), nullable=False),
        sa.Column('email', sa.String(length=255), nullable=True),
        sa.Column('billing_cycle', sa.String(length=50), server_default='monthly', nullable=False),
        sa.Column('coupon_code', sa.String(length=50), nullable=True),
        sa.Column('referral_code', sa.String(length=50), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index('ix_carts_cart_token', 'carts', ['cart_token'], unique=True)
    op.create_index('ix_carts_email', 'carts', ['email'])

    op.create_table(
        'cart_items',
        sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column('cart_id', sa.Integer(), sa.ForeignKey('carts.id', ondelete='CASCADE'), nullable=False),
        sa.Column('plan_id', sa.Integer(), sa.ForeignKey('plans.id', ondelete='CASCADE'), nullable=False),
        sa.Column('quantity', sa.Integer(), server_default='1', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint('cart_id', 'plan_id', name='uq_cart_item_plan'),
    )
    op.create_index('ix_cart_items_cart_id', 'cart_items', ['cart_id'])
    op.create_index('ix_cart_items_plan_id', 'cart_items', ['plan_id'])


def downgrade() -> None:
    op.drop_index('ix_cart_items_plan_id', table_name='cart_items')
    op.drop_index('ix_cart_items_cart_id', table_name='cart_items')
    op.drop_table('cart_items')

    op.drop_index('ix_carts_email', table_name='carts')
    op.drop_index('ix_carts_cart_token', table_name='carts')
    op.drop_table('carts')
