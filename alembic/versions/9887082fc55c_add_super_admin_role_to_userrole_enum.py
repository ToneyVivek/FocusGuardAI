"""add_super_admin_role_to_userrole_enum

Revision ID: 9887082fc55c
Revises: 3ad270f23138
Create Date: 2026-08-08 02:51:45.998953

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '9887082fc55c'
down_revision: Union[str, Sequence[str], None] = '3ad270f23138'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Add SUPER_ADMIN to userrole enum
    op.execute("ALTER TYPE userrole ADD VALUE 'SUPER_ADMIN' BEFORE 'ADMIN'")


def downgrade() -> None:
    """Downgrade schema."""
    # PostgreSQL doesn't support removing enum values directly
    # This would require recreating the type, which is complex
    # For now, we'll note that this downgrade is not supported
    pass
