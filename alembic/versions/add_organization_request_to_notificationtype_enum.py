"""add_organization_request_to_notificationtype_enum

Revision ID: org_req_notif_type
Revises: remove_account_status_changed
Create Date: 2026-08-29 10:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'org_req_notif_type'
down_revision: Union[str, Sequence[str], None] = 'remove_account_status_changed'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Add ORGANIZATION_REQUEST to notificationtype enum
    op.execute("ALTER TYPE notificationtype ADD VALUE 'ORGANIZATION_REQUEST' AFTER 'PRODUCTIVITY_INSIGHT'")


def downgrade() -> None:
    """Downgrade schema."""
    # PostgreSQL doesn't support removing enum values directly
    # This would require recreating the type, which is complex
    # For now, we'll note that this downgrade is not supported
    pass
