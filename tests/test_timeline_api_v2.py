"""Test timeline API response with actual authentication"""
import requests
import json

# OAuth2 login uses form data, not JSON
login_response = requests.post(
    "http://localhost:8000/api/v1/auth/login",
    data={"username": "toneyvivek1@gmail.com", "password": "password"}
)

print("Login Status:", login_response.status_code)
print("Login Response:", login_response.text)

if login_response.status_code == 200:
    token = login_response.json().get("access_token")
    print("Token obtained:", token[:50] + "..." if token else "None")
    
    # Call timeline API
    headers = {"Authorization": f"Bearer {token}"}
    timeline_response = requests.get(
        "http://localhost:8000/api/v1/analytics/user/3/timeline?limit=10",
        headers=headers
    )
    
    print("\nTimeline API Status:", timeline_response.status_code)
    print("\nTimeline Response:")
    print(json.dumps(timeline_response.json(), indent=2))
else:
    print("Failed to login")
