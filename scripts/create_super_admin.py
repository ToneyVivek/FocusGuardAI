"""
Super Admin Bootstrap Script

Creates the first SUPER_ADMIN user for the platform.
This script should only be run once after initial deployment.
"""
import sys
import getpass
from pathlib import Path

# Add project root to path
project_root = Path(__file__).parent.parent
sys.path.insert(0, str(project_root))

from app.core.security import get_password_hash
from app.database.session import SessionLocal
from app.models.models import User, UserRole


def check_super_admin_exists(db) -> bool:
    """Check if a SUPER_ADMIN already exists in the database."""
    return db.query(User).filter(User.role == UserRole.SUPER_ADMIN, User.is_deleted == False).first() is not None


def create_super_admin(db, full_name: str, email: str, password: str) -> User:
    """Create a SUPER_ADMIN user with the provided credentials."""
    hashed_password = get_password_hash(password)
    
    super_admin = User(
        email=email,
        full_name=full_name,
        hashed_password=hashed_password,
        role=UserRole.SUPER_ADMIN,
        organization_id=None,
        is_active=True,
        is_deleted=False,
    )
    
    db.add(super_admin)
    db.commit()
    db.refresh(super_admin)
    
    return super_admin


def main():
    """Main bootstrap script execution."""
    print("=" * 60)
    print("Super Admin Bootstrap Script")
    print("=" * 60)
    print()
    
    # Initialize database session
    db = SessionLocal()
    
    try:
        # Check if SUPER_ADMIN already exists
        if check_super_admin_exists(db):
            print("Super Admin already exists.")
            print("This script can only be run once to create the first platform owner.")
            print()
            print("To manage additional Super Admins, use the Super Admin Dashboard.")
            sys.exit(0)
        
        # Prompt for user input
        print("Please enter the following information for the first Super Admin:")
        print()
        
        full_name = input("Full Name: ").strip()
        if not full_name:
            print("Error: Full Name is required.")
            sys.exit(1)
        
        email = input("Email: ").strip()
        if not email:
            print("Error: Email is required.")
            sys.exit(1)
        
        # Validate email format (basic check)
        if "@" not in email or "." not in email:
            print("Error: Invalid email format.")
            sys.exit(1)
        
        password = getpass.getpass("Password: ")
        if not password:
            print("Error: Password is required.")
            sys.exit(1)
        
        if len(password) < 8:
            print("Error: Password must be at least 8 characters long.")
            sys.exit(1)
        
        confirm_password = getpass.getpass("Confirm Password: ")
        if password != confirm_password:
            print("Error: Passwords do not match.")
            sys.exit(1)
        
        print()
        print("Creating Super Admin...")
        
        # Create the SUPER_ADMIN
        super_admin = create_super_admin(db, full_name, email, password)
        
        print()
        print("=" * 60)
        print("SUCCESS!")
        print("=" * 60)
        print()
        print(f"Super Admin created successfully:")
        print(f"  ID: {super_admin.id}")
        print(f"  Name: {super_admin.full_name}")
        print(f"  Email: {super_admin.email}")
        print(f"  Role: {super_admin.role}")
        print()
        print("You can now login using:")
        print("  POST /api/v1/auth/login")
        print()
        print("After login, access the Super Admin Dashboard at:")
        print("  /super-admin/dashboard")
        print()
        
    except KeyboardInterrupt:
        print()
        print("Operation cancelled by user.")
        sys.exit(1)
    except Exception as e:
        print()
        print(f"Error: {e}")
        db.rollback()
        sys.exit(1)
    finally:
        db.close()


if __name__ == "__main__":
    main()
