"""add_role_field_to_invitations_table

Revision ID: 4f0907459793
Revises: 8d305d759b43
Create Date: 2026-08-08 02:53:35.577366

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '4f0907459793'
down_revision: Union[str, Sequence[str], None] = '8d305d759b43'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Add role column to invitations table
    op.add_column('invitations', sa.Column('role', sa.Enum('SUPER_ADMIN', 'ADMIN', 'EMPLOYEE', name='userrole'), nullable=False, server_default='EMPLOYEE'))
    
    # Create index on role
    op.create_index('ix_invitations_role', 'invitations', ['role'])
    
    # Update existing invitations to have EMPLOYEE role
    op.execute("UPDATE invitations SET role = 'EMPLOYEE' WHERE role IS NULL")


def downgrade() -> None:
    """Downgrade schema."""
    # Drop index
    op.drop_index('ix_invitations_role', table_name='invitations')
    
    # Drop column
    op.drop_column('invitations', 'role')
