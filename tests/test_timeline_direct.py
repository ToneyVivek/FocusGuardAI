"""Test timeline API directly without authentication"""
from app.database.session import SessionLocal
from app.models.models import User
from app.analytics.services.analytics_service import get_user_timeline
from datetime import date, timedelta

db = SessionLocal()

# Get a user with organization (specifically user ID 3)
user = db.query(User).filter(User.id == 3).first()

if user:
    print(f"Testing with user: {user.email} (ID: {user.id})")
    print(f"Organization ID: {user.organization_id}")
    
    # Test with last 7 days
    end_date = date.today()
    start_date = end_date - timedelta(days=7)
    
    print(f"\nDate range: {start_date} to {end_date}")
    
    timeline = get_user_timeline(db, user, start_date, end_date, limit=20)
    
    print(f"\nTimeline items: {len(timeline.items)}")
    
    # Look for the specific domains
    for item in timeline.items:
        if item.website_domain in ["leetcode.com", "geeksforgeeks.org", "chatgpt.com"]:
            print(f"\n{item.website_domain}:")
            print(f"  Category: {item.category}")
            print(f"  Productivity: {item.productivity}")
            print(f"  Time: {item.start_time}")
else:
    print("No user with organization found")

db.close()
