"""remove_account_status_changed_from_notifications

Revision ID: remove_account_status_changed
Revises: add_notifications_table
Create Date: 2026-08-20 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'remove_account_status_changed'
down_revision: Union[str, Sequence[str], None] = 'add_notifications_table'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema - remove ACCOUNT_STATUS_CHANGED from notificationtype enum."""
    # Step 1: Create new enum without ACCOUNT_STATUS_CHANGED
    new_notification_type = postgresql.ENUM(
        'PASSWORD_RESET_REQUEST', 'PASSWORD_RESET_APPROVED', 'PASSWORD_RESET_REJECTED',
        'ORGANIZATION_INVITATION', 'INVITATION_ACCEPTED',
        'PRODUCTIVITY_INSIGHT',
        name='notificationtype_new',
        create_type=True
    )
    new_notification_type.create(op.get_bind())
    
    # Step 2: Alter the type column to use the new enum
    op.execute("ALTER TABLE notifications ALTER COLUMN type TYPE notificationtype_new USING type::text::notificationtype_new")
    
    # Step 3: Drop the old enum
    old_notification_type = postgresql.ENUM(
        'PASSWORD_RESET_REQUEST', 'PASSWORD_RESET_APPROVED', 'PASSWORD_RESET_REJECTED',
        'ORGANIZATION_INVITATION', 'INVITATION_ACCEPTED', 'ACCOUNT_STATUS_CHANGED',
        'PRODUCTIVITY_INSIGHT',
        name='notificationtype',
        create_type=True
    )
    old_notification_type.drop(op.get_bind())
    
    # Step 4: Rename the new enum to the original name
    op.execute("ALTER TYPE notificationtype_new RENAME TO notificationtype")


def downgrade() -> None:
    """Downgrade schema - add ACCOUNT_STATUS_CHANGED back to notificationtype enum."""
    # Step 1: Create new enum with ACCOUNT_STATUS_CHANGED
    new_notification_type = postgresql.ENUM(
        'PASSWORD_RESET_REQUEST', 'PASSWORD_RESET_APPROVED', 'PASSWORD_RESET_REJECTED',
        'ORGANIZATION_INVITATION', 'INVITATION_ACCEPTED', 'ACCOUNT_STATUS_CHANGED',
        'PRODUCTIVITY_INSIGHT',
        name='notificationtype_new',
        create_type=True
    )
    new_notification_type.create(op.get_bind())
    
    # Step 2: Alter the type column to use the new enum
    op.execute("ALTER TABLE notifications ALTER COLUMN type TYPE notificationtype_new USING type::text::notificationtype_new")
    
    # Step 3: Drop the old enum
    old_notification_type = postgresql.ENUM(
        'PASSWORD_RESET_REQUEST', 'PASSWORD_RESET_APPROVED', 'PASSWORD_RESET_REJECTED',
        'ORGANIZATION_INVITATION', 'INVITATION_ACCEPTED',
        'PRODUCTIVITY_INSIGHT',
        name='notificationtype',
        create_type=True
    )
    old_notification_type.drop(op.get_bind())
    
    # Step 4: Rename the new enum to the original name
    op.execute("ALTER TYPE notificationtype_new RENAME TO notificationtype")
