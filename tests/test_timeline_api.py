"""Test timeline API response"""
import requests
import json

# Get a fresh token first
auth_response = requests.post(
    "http://localhost:8000/api/v1/auth/login",
    json={"username": "toneyvivek1@gmail.com", "password": "password"}
)
print("Auth Response:", auth_response.json())
token = auth_response.json().get("access_token")

if not token:
    print("ERROR: No access token in response")
    exit(1)

print("Token obtained:", token[:50] + "...")

# Call timeline API
headers = {"Authorization": f"Bearer {token}"}
timeline_response = requests.get(
    "http://localhost:8000/api/v1/analytics/user/3/timeline?limit=5",
    headers=headers
)

print("\nTimeline API Status:", timeline_response.status_code)
print("\nTimeline Response:")
print(json.dumps(timeline_response.json(), indent=2))
