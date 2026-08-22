"""add_password_reset_requests_table

Revision ID: 5a119f2a42d1
Revises: 9887082fc55c
Create Date: 2026-08-16 19:04:49.949531

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = '5a119f2a42d1'
down_revision: Union[str, Sequence[str], None] = 'i3j4k5l6m7n8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Create password_reset_request_status enum if it doesn't exist
    password_reset_request_status = postgresql.ENUM(
        'PENDING', 'APPROVED', 'REJECTED', 'USED', 'EXPIRED',
        name='passwordresetrequeststatus',
        create_type=False
    )
    
    # Try to create the enum, ignore if it already exists
    try:
        password_reset_request_status.create(op.get_bind())
    except Exception:
        pass  # Enum already exists

    # Check if table already exists
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    if 'password_reset_requests' in inspector.get_table_names():
        return  # Table already exists, skip migration

    # Create password_reset_requests table
    op.create_table('password_reset_requests',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('organization_id', sa.Integer(), nullable=False),
        sa.Column('status', password_reset_request_status, nullable=False),
        sa.Column('requested_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('reviewed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('reviewed_by', sa.Integer(), nullable=True),
        sa.Column('approved_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('reset_token_hash', sa.String(64), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['organization_id'], ['organizations.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['reviewed_by'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id')
    )
    
    # Create indexes
    with op.batch_alter_table('password_reset_requests', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_password_reset_requests_id'), ['id'], unique=False)
        batch_op.create_index(batch_op.f('ix_password_reset_requests_user_id'), ['user_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_password_reset_requests_organization_id'), ['organization_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_password_reset_requests_status'), ['status'], unique=False)
        batch_op.create_index(batch_op.f('ix_password_reset_requests_expires_at'), ['expires_at'], unique=False)
        batch_op.create_index(batch_op.f('ix_password_reset_requests_reset_token_hash'), ['reset_token_hash'], unique=True)
        batch_op.create_index(batch_op.f('ix_password_reset_requests_reviewed_by'), ['reviewed_by'], unique=False)
        batch_op.create_index('idx_password_reset_org_pending', ['organization_id', 'status'], unique=False)
        batch_op.create_index('idx_password_reset_user_status', ['user_id', 'status'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    # Drop indexes
    with op.batch_alter_table('password_reset_requests', schema=None) as batch_op:
        batch_op.drop_index('idx_password_reset_user_status')
        batch_op.drop_index('idx_password_reset_org_pending')
        batch_op.drop_index(batch_op.f('ix_password_reset_requests_reviewed_by'))
        batch_op.drop_index(batch_op.f('ix_password_reset_requests_reset_token_hash'))
        batch_op.drop_index(batch_op.f('ix_password_reset_requests_expires_at'))
        batch_op.drop_index(batch_op.f('ix_password_reset_requests_status'))
        batch_op.drop_index(batch_op.f('ix_password_reset_requests_organization_id'))
        batch_op.drop_index(batch_op.f('ix_password_reset_requests_user_id'))
        batch_op.drop_index(batch_op.f('ix_password_reset_requests_id'))

    # Drop table
    op.drop_table('password_reset_requests')
    
    # Drop enum
    password_reset_request_status = postgresql.ENUM(
        'PENDING', 'APPROVED', 'REJECTED', 'USED', 'EXPIRED',
        name='passwordresetrequeststatus',
        create_type=True
    )
    password_reset_request_status.drop(op.get_bind())
