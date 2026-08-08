"""add_organizationstatus_enum_and_fields

Revision ID: 8d305d759b43
Revises: 9887082fc55c
Create Date: 2026-08-08 02:52:40.893788

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '8d305d759b43'
down_revision: Union[str, Sequence[str], None] = '9887082fc55c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Create organizationstatus enum
    organizationstatus_enum = sa.Enum('PENDING', 'ACTIVE', 'SUSPENDED', 'ARCHIVED', name='organizationstatus')
    organizationstatus_enum.create(op.get_bind())
    
    # Add new columns to organizations table
    op.add_column('organizations', sa.Column('industry', sa.String(), nullable=True))
    op.add_column('organizations', sa.Column('address', sa.Text(), nullable=True))
    op.add_column('organizations', sa.Column('timezone', sa.String(), nullable=True))
    op.add_column('organizations', sa.Column('status', sa.Enum('PENDING', 'ACTIVE', 'SUSPENDED', 'ARCHIVED', name='organizationstatus'), nullable=False, server_default='PENDING'))
    op.add_column('organizations', sa.Column('owner_admin_id', sa.Integer(), nullable=True))
    
    # Create foreign key for owner_admin_id
    op.create_foreign_key(
        'fk_organizations_owner_admin_id_users',
        'organizations', 'users',
        ['owner_admin_id'], ['id'],
        ondelete='SET NULL'
    )
    
    # Create indexes
    op.create_index('ix_organizations_status', 'organizations', ['status'])
    op.create_index('ix_organizations_owner_admin_id', 'organizations', ['owner_admin_id'])
    
    # Update existing organizations to have PENDING status
    op.execute("UPDATE organizations SET status = 'PENDING' WHERE status IS NULL")


def downgrade() -> None:
    """Downgrade schema."""
    # Drop indexes
    op.drop_index('ix_organizations_owner_admin_id', table_name='organizations')
    op.drop_index('ix_organizations_status', table_name='organizations')
    
    # Drop foreign key
    op.drop_constraint('fk_organizations_owner_admin_id_users', 'organizations', type_='foreignkey')
    
    # Drop columns
    op.drop_column('organizations', 'owner_admin_id')
    op.drop_column('organizations', 'status')
    op.drop_column('organizations', 'timezone')
    op.drop_column('organizations', 'address')
    op.drop_column('organizations', 'industry')
    
    # Drop organizationstatus enum
    sa.Enum(name='organizationstatus').drop(op.get_bind())
