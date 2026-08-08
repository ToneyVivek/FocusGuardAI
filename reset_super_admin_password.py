"""
Reset Super Admin password for testing purposes.
"""
from app.database.session import SessionLocal
from app.models.models import User
from app.core.security import get_password_hash

def reset_super_admin_password():
    db = SessionLocal()
    try:
        super_admin = db.query(User).filter(User.role == 'SUPER_ADMIN').first()
        if super_admin:
            new_password = "SuperAdmin123!"
            super_admin.hashed_password = get_password_hash(new_password)
            db.commit()
            print(f"✓ Super Admin password reset successfully")
            print(f"  Email: {super_admin.email}")
            print(f"  New password: {new_password}")
        else:
            print("✗ No Super Admin found")
    except Exception as e:
        print(f"✗ Error: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    reset_super_admin_password()
