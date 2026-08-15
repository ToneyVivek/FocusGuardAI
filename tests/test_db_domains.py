"""Check what domains exist in the database"""
from app.database.session import SessionLocal
from app.models.analytics import BrowserActivity

db = SessionLocal()

# Get recent browser activities with their domains and productivity
activities = db.query(BrowserActivity).order_by(BrowserActivity.session_start_time.desc()).limit(20).all()

print("Recent browser activities:")
for activity in activities:
    print(f"Domain: {activity.website_domain}")
    print(f"  Category: {activity.website_category}")
    print(f"  Productivity: {activity.productivity_classification}")
    print(f"  Time: {activity.session_start_time}")
    print()

db.close()
