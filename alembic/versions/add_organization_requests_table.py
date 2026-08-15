"""Add organization_requests table

Revision ID: h2i3j4k5l6m7
Revises: c717939e787d
Create Date: 2026-08-09 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'h2i3j4k5l6m7'
down_revision: Union[str, Sequence[str], None] = 'c717939e787d'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Create organization_requests table using existing enum
    op.create_table('organization_requests',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('organization_name', sa.String(), nullable=False),
        sa.Column('industry', sa.String(), nullable=True),
        sa.Column('address', sa.Text(), nullable=True),
        sa.Column('timezone', sa.String(), nullable=True),
        sa.Column('requester_full_name', sa.String(), nullable=False),
        sa.Column('requester_email', sa.String(), nullable=False),
        sa.Column('status', sa.Enum('PENDING', 'APPROVED', 'REJECTED', name='organizationrequeststatus', create_type=False), nullable=False),
        sa.Column('rejection_reason', sa.Text(), nullable=True),
        sa.Column('reviewed_by', sa.Integer(), nullable=True),
        sa.Column('reviewed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['reviewed_by'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id')
    )
    
    # Create indexes
    with op.batch_alter_table('organization_requests', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_organization_requests_id'), ['id'], unique=False)
        batch_op.create_index(batch_op.f('ix_organization_requests_organization_name'), ['organization_name'], unique=False)
        batch_op.create_index(batch_op.f('ix_organization_requests_requester_email'), ['requester_email'], unique=False)
        batch_op.create_index(batch_op.f('ix_organization_requests_status'), ['status'], unique=False)
        batch_op.create_index(batch_op.f('ix_organization_requests_reviewed_by'), ['reviewed_by'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    # Drop indexes
    with op.batch_alter_table('organization_requests', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_organization_requests_reviewed_by'))
        batch_op.drop_index(batch_op.f('ix_organization_requests_status'))
        batch_op.drop_index(batch_op.f('ix_organization_requests_requester_email'))
        batch_op.drop_index(batch_op.f('ix_organization_requests_organization_name'))
        batch_op.drop_index(batch_op.f('ix_organization_requests_id'))
    
    # Drop table
    op.drop_table('organization_requests')
    
    # Drop enum
    sa.Enum(name='organizationrequeststatus').drop(op.get_bind())
