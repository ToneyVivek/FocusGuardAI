"""
Check existing organization data for testing
"""
from app.database.session import SessionLocal
from app.models.models import Organization, User

db = SessionLocal()
try:
    orgs = db.query(Organization).all()
    print(f'Total organizations: {len(orgs)}')
    for org in orgs:
        admins = db.query(User).filter(User.organization_id == org.id, User.role == 'ADMIN', User.is_deleted == False).all()
        employees = db.query(User).filter(User.organization_id == org.id, User.role == 'EMPLOYEE', User.is_deleted == False).all()
        print(f'Org {org.id} ({org.organization_name}): {len(admins)} admins, {len(employees)} employees')
        if admins:
            print(f'  Admins: {[a.email for a in admins]}')
        if employees:
            print(f'  Employees: {[e.email for e in employees[:3]]}')
finally:
    db.close()
