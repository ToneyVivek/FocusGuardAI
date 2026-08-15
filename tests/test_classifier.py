"""Test canonical classification service"""
from app.services.classification_service import classification_service

# Test leetcode.com
cat1, prod1 = classification_service.classify_website("leetcode.com")
print(f"leetcode.com -> Category: {cat1}, Productivity: {prod1}")

# Test geeksforgeeks.org
cat2, prod2 = classification_service.classify_website("geeksforgeeks.org")
print(f"geeksforgeeks.org -> Category: {cat2}, Productivity: {prod2}")

# Test chatgpt.com
cat3, prod3 = classification_service.classify_website("chatgpt.com")
print(f"chatgpt.com -> Category: {cat3}, Productivity: {prod3}")

# Test google.com (should be NEUTRAL)
cat4, prod4 = classification_service.classify_website("google.com")
print(f"google.com -> Category: {cat4}, Productivity: {prod4}")

# Test facebook.com (should be NON_PRODUCTIVE)
cat5, prod5 = classification_service.classify_website("facebook.com")
print(f"facebook.com -> Category: {cat5}, Productivity: {prod5}")
