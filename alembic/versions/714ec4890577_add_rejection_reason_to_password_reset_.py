"""add_rejection_reason_to_password_reset_requests

Revision ID: 714ec4890577
Revises: 5a119f2a42d1
Create Date: 2026-08-16 19:55:04.305090

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '714ec4890577'
down_revision: Union[str, Sequence[str], None] = '5a119f2a42d1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('password_reset_requests', sa.Column('rejection_reason', sa.Text(), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('password_reset_requests', 'rejection_reason')
