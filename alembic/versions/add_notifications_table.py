"""add_notifications_table

Revision ID: add_notifications_table
Revises: d95090bd5a57
Create Date: 2026-08-18 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'add_notifications_table'
down_revision: Union[str, Sequence[str], None] = 'd95090bd5a57'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Create notification_type enum if it doesn't exist
    notification_type = postgresql.ENUM(
        'PASSWORD_RESET_REQUEST', 'PASSWORD_RESET_APPROVED', 'PASSWORD_RESET_REJECTED',
        'ORGANIZATION_INVITATION', 'INVITATION_ACCEPTED', 'ACCOUNT_STATUS_CHANGED',
        'PRODUCTIVITY_INSIGHT',
        name='notificationtype',
        create_type=False
    )
    
    # Try to create the enum, ignore if it already exists
    try:
        notification_type.create(op.get_bind())
    except Exception:
        pass  # Enum already exists

    # Check if table already exists
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    if 'notifications' in inspector.get_table_names():
        return  # Table already exists, skip migration

    # Create notifications table
    op.create_table('notifications',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('organization_id', sa.Integer(), nullable=True),
        sa.Column('type', notification_type, nullable=False),
        sa.Column('title', sa.String(255), nullable=False),
        sa.Column('message', sa.Text(), nullable=False),
        sa.Column('reference_id', sa.Integer(), nullable=True),
        sa.Column('reference_type', sa.String(100), nullable=True),
        sa.Column('is_read', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('read_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['organization_id'], ['organizations.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    
    # Create indexes
    with op.batch_alter_table('notifications', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_notifications_id'), ['id'], unique=False)
        batch_op.create_index(batch_op.f('ix_notifications_user_id'), ['user_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_notifications_organization_id'), ['organization_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_notifications_type'), ['type'], unique=False)
        batch_op.create_index(batch_op.f('ix_notifications_is_read'), ['is_read'], unique=False)
        batch_op.create_index(batch_op.f('ix_notifications_reference_id'), ['reference_id'], unique=False)
        batch_op.create_index(batch_op.f('ix_notifications_reference_type'), ['reference_type'], unique=False)
        batch_op.create_index('idx_notifications_user_unread', ['user_id', 'is_read'], unique=False)
        batch_op.create_index('idx_notifications_org_type', ['organization_id', 'type'], unique=False)
        batch_op.create_index('idx_notifications_reference', ['reference_type', 'reference_id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    # Drop indexes
    with op.batch_alter_table('notifications', schema=None) as batch_op:
        batch_op.drop_index('idx_notifications_reference')
        batch_op.drop_index('idx_notifications_org_type')
        batch_op.drop_index('idx_notifications_user_unread')
        batch_op.drop_index(batch_op.f('ix_notifications_reference_type'))
        batch_op.drop_index(batch_op.f('ix_notifications_reference_id'))
        batch_op.drop_index(batch_op.f('ix_notifications_is_read'))
        batch_op.drop_index(batch_op.f('ix_notifications_type'))
        batch_op.drop_index(batch_op.f('ix_notifications_organization_id'))
        batch_op.drop_index(batch_op.f('ix_notifications_user_id'))
        batch_op.drop_index(batch_op.f('ix_notifications_id'))

    # Drop table
    op.drop_table('notifications')
    
    # Drop enum
    notification_type = postgresql.ENUM(
        'PASSWORD_RESET_REQUEST', 'PASSWORD_RESET_APPROVED', 'PASSWORD_RESET_REJECTED',
        'ORGANIZATION_INVITATION', 'INVITATION_ACCEPTED', 'ACCOUNT_STATUS_CHANGED',
        'PRODUCTIVITY_INSIGHT',
        name='notificationtype',
        create_type=True
    )
    notification_type.drop(op.get_bind())
