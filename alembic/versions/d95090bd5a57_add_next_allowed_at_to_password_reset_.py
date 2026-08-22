"""add_next_allowed_at_to_password_reset_requests

Revision ID: d95090bd5a57
Revises: 714ec4890577
Create Date: 2026-08-16 20:01:33.106150

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd95090bd5a57'
down_revision: Union[str, Sequence[str], None] = '714ec4890577'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('password_reset_requests', sa.Column('next_allowed_at', sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('password_reset_requests', 'next_allowed_at')
