"""Check for old records with NON_PRODUCTIVE classification"""
from app.database.session import SessionLocal
from app.models.analytics import BrowserActivity
from datetime import datetime, timedelta

db = SessionLocal()

# Get leetcode.com records with NON_PRODUCTIVE classification
leetcode_non_productive = db.query(BrowserActivity).filter(
    BrowserActivity.website_domain == "leetcode.com",
    BrowserActivity.productivity_classification == "NON_PRODUCTIVE"
).order_by(BrowserActivity.session_start_time.desc()).limit(10).all()

print("leetcode.com records with NON_PRODUCTIVE:")
for activity in leetcode_non_productive:
    print(f"  Time: {activity.session_start_time}")
    print(f"  Category: {activity.website_category}")
    print(f"  Productivity: {activity.productivity_classification}")
    print()

# Get chatgpt.com records with NON_PRODUCTIVE classification
chatgpt_non_productive = db.query(BrowserActivity).filter(
    BrowserActivity.website_domain == "chatgpt.com",
    BrowserActivity.productivity_classification == "NON_PRODUCTIVE"
).order_by(BrowserActivity.session_start_time.desc()).limit(10).all()

print("chatgpt.com records with NON_PRODUCTIVE:")
for activity in chatgpt_non_productive:
    print(f"  Time: {activity.session_start_time}")
    print(f"  Category: {activity.website_category}")
    print(f"  Productivity: {activity.productivity_classification}")
    print()

# Get geeksforgeeks.org records
geeksforgeeks = db.query(BrowserActivity).filter(
    BrowserActivity.website_domain == "geeksforgeeks.org"
).order_by(BrowserActivity.session_start_time.desc()).limit(10).all()

print("geeksforgeeks.org records:")
for activity in geeksforgeeks:
    print(f"  Time: {activity.session_start_time}")
    print(f"  Category: {activity.website_category}")
    print(f"  Productivity: {activity.productivity_classification}")
    print()

db.close()
