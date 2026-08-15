"""Merge organization_requests table with invitations role field

Revision ID: i3j4k5l6m7n8
Revises: h2i3j4k5l6m7, 4f0907459793
Create Date: 2026-08-09 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'i3j4k5l6m7n8'
down_revision: Union[str, Sequence[str], None] = ('h2i3j4k5l6m7', '4f0907459793')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Merge branches - no schema changes needed."""
    pass


def downgrade() -> None:
    """Unmerge branches - no schema changes needed."""
    pass
