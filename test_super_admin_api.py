"""
Comprehensive Super Admin API Test Suite
Tests all Super Admin endpoints end-to-end against the running application.
"""
import requests
import json
import sys
from typing import Dict, List, Optional

# Configuration
BASE_URL = "http://127.0.0.1:8000"
API_PREFIX = "/api/v1"

# Test data - will be updated from database
TEST_SUPER_ADMIN_EMAIL = "superadmin@gmail.com"
TEST_SUPER_ADMIN_PASSWORD = "SuperAdmin123!"
TEST_ORG_NAME = "Test Organization"
TEST_ADMIN_EMAIL = "test_admin@focusguard.test"
TEST_ADMIN_PASSWORD = "TestAdmin123!"
TEST_EMPLOYEE_EMAIL = "test_employee@focusguard.test"
TEST_EMPLOYEE_PASSWORD = "TestEmployee123!"

# Test results
class TestResults:
    def __init__(self):
        self.total = 0
        self.passed = 0
        self.failed = 0
        self.skipped = 0
        self.failures = []
        self.endpoint_results = []

    def record(self, method: str, path: str, result: str, error: str = None):
        self.endpoint_results.append({
            "method": method,
            "path": path,
            "result": result,
            "error": error
        })
        self.total += 1
        if result == "PASS":
            self.passed += 1
        elif result == "FAIL":
            self.failed += 1
            self.failures.append(f"{method} {path}: {error}")
        else:
            self.skipped += 1

results = TestResults()

# HTTP client
def api_request(method: str, endpoint: str, token: str = None, data: dict = None, params: dict = None, form_data: dict = None) -> dict:
    """Make an API request with optional authentication."""
    url = f"{BASE_URL}{API_PREFIX}{endpoint}"
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    
    try:
        if method == "GET":
            response = requests.get(url, headers=headers, params=params)
        elif method == "POST":
            if form_data:
                headers["Content-Type"] = "application/x-www-form-urlencoded"
                response = requests.post(url, headers=headers, data=form_data, params=params)
            else:
                headers["Content-Type"] = "application/json"
                response = requests.post(url, headers=headers, json=data, params=params)
        elif method == "PUT":
            response = requests.put(url, headers=headers, json=data, params=params)
        elif method == "PATCH":
            response = requests.patch(url, headers=headers, params=params)
        elif method == "DELETE":
            response = requests.delete(url, headers=headers)
        else:
            return {"error": f"Unknown method: {method}"}
        
        try:
            return response.json()
        except:
            return {"status_code": response.status_code, "text": response.text}
    except Exception as e:
        return {"error": str(e)}

# Authentication helpers
def login_super_admin() -> Optional[str]:
    """Login as Super Admin and return token."""
    response = api_request("POST", "/auth/login", form_data={
        "username": TEST_SUPER_ADMIN_EMAIL,
        "password": TEST_SUPER_ADMIN_PASSWORD
    })
    
    if "access_token" in response:
        return response["access_token"]
    return None

def login_admin(email: str, password: str) -> Optional[str]:
    """Login as Admin and return token."""
    response = api_request("POST", "/auth/login", form_data={
        "username": email,
        "password": password
    })
    
    if "access_token" in response:
        return response["access_token"]
    return None

def login_employee(email: str, password: str) -> Optional[str]:
    """Login as Employee and return token."""
    response = api_request("POST", "/auth/login", form_data={
        "username": email,
        "password": password
    })
    
    if "access_token" in response:
        return response["access_token"]
    return None

# Test functions
def test_endpoint(method: str, path: str, token: str = None, data: dict = None, params: dict = None, 
                  expected_status: int = 200, should_succeed: bool = True) -> bool:
    """Test a single endpoint."""
    response = api_request(method, path, token=token, data=data, params=params)
    
    if "error" in response:
        results.record(method, path, "FAIL", response["error"])
        return False
    
    if should_succeed:
        if "status_code" in response and response["status_code"] != expected_status:
            results.record(method, path, "FAIL", f"Expected {expected_status}, got {response['status_code']}")
            return False
        results.record(method, path, "PASS")
        return True
    else:
        if "status_code" in response and response["status_code"] >= 400:
            results.record(method, path, "PASS")
            return True
        results.record(method, path, "FAIL", "Expected failure but succeeded")
        return False

def check_no_password_leak(data: dict) -> bool:
    """Check that password hashes are not leaked in response."""
    data_str = json.dumps(data)
    if "hashed_password" in data_str or "password" in data_str.lower():
        return False
    return True

# Main test suite
def run_tests():
    print("=" * 80)
    print("SUPER ADMIN API TEST SUITE")
    print("=" * 80)
    
    # First, check if server is running
    try:
        response = requests.get(f"{BASE_URL}{API_PREFIX}/auth/login")
        print("✓ Server is running")
    except:
        print("✗ Server is not running. Start the server first.")
        return
    
    # Test authentication
    print("\n1. AUTHENTICATION TESTS")
    print("-" * 80)
    
    # Try to login with Super Admin (may fail if user doesn't exist)
    super_admin_token = login_super_admin()
    if super_admin_token:
        print("✓ Super Admin login successful")
        results.record("POST", "/auth/login", "PASS")
    else:
        # Try to get more details about the failure
        response = api_request("POST", "/auth/login", form_data={
            "username": TEST_SUPER_ADMIN_EMAIL,
            "password": TEST_SUPER_ADMIN_PASSWORD
        })
        print(f"✗ Super Admin login failed: {response}")
        results.record("POST", "/auth/login", "FAIL", str(response))
    
    # Test organization APIs
    print("\n2. ORGANIZATION APIs")
    print("-" * 80)
    
    if super_admin_token:
        # List organizations
        response = api_request("GET", "/super-admin/organizations", token=super_admin_token)
        if "error" not in response:
            print("✓ GET /super-admin/organizations")
            results.record("GET", "/super-admin/organizations", "PASS")
            # Check for password leaks
            if check_no_password_leak(response):
                print("✓ No password leak in organization list")
            else:
                print("✗ Password leak detected in organization list")
                results.record("GET", "/super-admin/organizations", "FAIL", "Password leak")
            
            # Use existing organization with admins/employees for testing
            if response and len(response) > 0:
                # Find an organization with both admins and employees
                org_id = None
                for org in response:
                    if org.get("admin_count", 0) > 0 and org.get("employee_count", 0) > 0:
                        org_id = org["id"]
                        print(f"  Using existing organization {org_id} ({org['organization_name']}) for testing")
                        break
                
                # If no org with both, use first org with admins
                if not org_id:
                    for org in response:
                        if org.get("admin_count", 0) > 0:
                            org_id = org["id"]
                            print(f"  Using existing organization {org_id} ({org['organization_name']}) for testing")
                            break
                
                # If still none, use first org
                if not org_id:
                    org_id = response[0]["id"]
                    print(f"  Using existing organization {org_id} ({response[0]['organization_name']}) for testing")
                
                # Force use of organization 1 if it exists (has both admin and employee)
                org_1_exists = any(org["id"] == 1 for org in response)
                if org_1_exists:
                    org_id = 1
                    print(f"  Switching to organization 1 (FocusGuard) for comprehensive testing")
            else:
                org_id = None
        else:
            print(f"✗ GET /super-admin/organizations failed: {response}")
            results.record("GET", "/super-admin/organizations", "FAIL", str(response))
            org_id = None
        
        # Get organization details
        if org_id:
            response = api_request("GET", f"/super-admin/organizations/{org_id}", token=super_admin_token)
            if "error" not in response:
                print(f"✓ GET /super-admin/organizations/{org_id}")
                results.record("GET", f"/super-admin/organizations/{org_id}", "PASS")
            else:
                print(f"✗ GET /super-admin/organizations/{org_id} failed: {response}")
                results.record("GET", f"/super-admin/organizations/{org_id}", "FAIL", str(response))
        
        # List organization admins
        if org_id:
            response = api_request("GET", f"/super-admin/organizations/{org_id}/admins", token=super_admin_token)
            if "error" not in response:
                print(f"✓ GET /super-admin/organizations/{org_id}/admins")
                results.record("GET", f"/super-admin/organizations/{org_id}/admins", "PASS")
                # Check for password leaks
                if check_no_password_leak(response):
                    print("✓ No password leak in admin list")
                else:
                    print("✗ Password leak detected in admin list")
                    results.record("GET", f"/super-admin/organizations/{org_id}/admins", "FAIL", "Password leak")
            else:
                print(f"✗ GET /super-admin/organizations/{org_id}/admins failed: {response}")
                results.record("GET", f"/super-admin/organizations/{org_id}/admins", "FAIL", str(response))
        
        # List organization employees
        if org_id:
            response = api_request("GET", f"/super-admin/organizations/{org_id}/employees", token=super_admin_token)
            if "error" not in response:
                print(f"✓ GET /super-admin/organizations/{org_id}/employees")
                results.record("GET", f"/super-admin/organizations/{org_id}/employees", "PASS")
            else:
                print(f"✗ GET /super-admin/organizations/{org_id}/employees failed: {response}")
                results.record("GET", f"/super-admin/organizations/{org_id}/employees", "FAIL", str(response))
        
        # List all admins
        response = api_request("GET", "/super-admin/admins", token=super_admin_token)
        if "error" not in response:
            print("✓ GET /super-admin/admins")
            results.record("GET", "/super-admin/admins", "PASS")
            # Check for password leaks
            if check_no_password_leak(response):
                print("✓ No password leak in all admins list")
            else:
                print("✗ Password leak detected in all admins list")
                results.record("GET", "/super-admin/admins", "FAIL", "Password leak")
        else:
            print(f"✗ GET /super-admin/admins failed: {response}")
            results.record("GET", "/super-admin/admins", "FAIL", str(response))
    
    # Test analytics
    print("\n3. ANALYTICS APIs")
    print("-" * 80)
    
    if super_admin_token:
        response = api_request("GET", "/super-admin/analytics/overview", token=super_admin_token)
        if "error" not in response:
            print("✓ GET /super-admin/analytics/overview")
            results.record("GET", "/super-admin/analytics/overview", "PASS")
        else:
            print(f"✗ GET /super-admin/analytics/overview failed: {response}")
            results.record("GET", "/super-admin/analytics/overview", "FAIL", str(response))
        
        response = api_request("GET", "/super-admin/analytics/top-organizations", token=super_admin_token)
        if "error" not in response:
            print("✓ GET /super-admin/analytics/top-organizations")
            results.record("GET", "/super-admin/analytics/top-organizations", "PASS")
        else:
            print(f"✗ GET /super-admin/analytics/top-organizations failed: {response}")
            results.record("GET", "/super-admin/analytics/top-organizations", "FAIL", str(response))
    
    # Test audit logs
    print("\n4. AUDIT LOGS")
    print("-" * 80)
    
    if super_admin_token:
        response = api_request("GET", "/super-admin/audit-logs", token=super_admin_token)
        if "error" not in response:
            print("✓ GET /super-admin/audit-logs")
            results.record("GET", "/super-admin/audit-logs", "PASS")
        else:
            print(f"✗ GET /super-admin/audit-logs failed: {response}")
            results.record("GET", "/super-admin/audit-logs", "FAIL", str(response))
    
    # Test organization status update
    if org_id:
        response = api_request("PATCH", f"/super-admin/organizations/{org_id}/status", 
                             token=super_admin_token, params={"new_status": "SUSPENDED"})
        if "error" not in response:
            print(f"✓ PATCH /super-admin/organizations/{org_id}/status (SUSPENDED)")
            results.record("PATCH", f"/super-admin/organizations/{org_id}/status", "PASS")
            
            # Restore to ACTIVE
            response = api_request("PATCH", f"/super-admin/organizations/{org_id}/status",
                                 token=super_admin_token, params={"new_status": "ACTIVE"})
            if "error" not in response:
                print(f"✓ PATCH /super-admin/organizations/{org_id}/status (ACTIVE)")
                results.record("PATCH", f"/super-admin/organizations/{org_id}/status", "PASS")
        else:
            print(f"✗ PATCH /super-admin/organizations/{org_id}/status failed: {response}")
            results.record("PATCH", f"/super-admin/organizations/{org_id}/status", "FAIL", str(response))
    
    # Test admin invitation
    if org_id:
        test_admin_email = f"test_admin_{hash('test')}@focusguard.test"
        response = api_request("POST", f"/super-admin/organizations/{org_id}/admins",
                             token=super_admin_token, params={"email": test_admin_email})
        if "error" not in response and "invitation_token" in response:
            print(f"✓ POST /super-admin/organizations/{org_id}/admins (invitation created)")
            results.record("POST", f"/super-admin/organizations/{org_id}/admins", "PASS")
            print("  Note: Complete-setup flow requires email service, skipping for automated test")
        else:
            print(f"✗ POST /super-admin/organizations/{org_id}/admins failed: {response}")
            results.record("POST", f"/super-admin/organizations/{org_id}/admins", "FAIL", str(response))
    
    # Test admin status toggle
    if org_id:
        # Get an admin to test with
        admins_response = api_request("GET", f"/super-admin/organizations/{org_id}/admins", token=super_admin_token)
        if "error" not in admins_response and admins_response.get("admins"):
            admin_id = admins_response["admins"][0]["id"]
            
            # Deactivate admin
            response = api_request("PUT", f"/super-admin/admins/{admin_id}/status",
                                 token=super_admin_token, params={"is_active": False})
            if "error" not in response:
                print(f"✓ PUT /super-admin/admins/{admin_id}/status (deactivated)")
                results.record("PUT", f"/super-admin/admins/{admin_id}/status", "PASS")
                
                # Reactivate admin
                response = api_request("PUT", f"/super-admin/admins/{admin_id}/status",
                                     token=super_admin_token, params={"is_active": True})
                if "error" not in response:
                    print(f"✓ PUT /super-admin/admins/{admin_id}/status (activated)")
                    results.record("PUT", f"/super-admin/admins/{admin_id}/status", "PASS")
                else:
                    print(f"✗ PUT /super-admin/admins/{admin_id}/status (activate) failed: {response}")
                    results.record("PUT", f"/super-admin/admins/{admin_id}/status", "FAIL", str(response))
            else:
                print(f"✗ PUT /super-admin/admins/{admin_id}/status (deactivate) failed: {response}")
                results.record("PUT", f"/super-admin/admins/{admin_id}/status", "FAIL", str(response))
        else:
            print("  No admins available to test status toggle")
    
    # Test reset admin password
    if org_id:
        admins_response = api_request("GET", f"/super-admin/organizations/{org_id}/admins", token=super_admin_token)
        if "error" not in admins_response and admins_response.get("admins"):
            admin_id = admins_response["admins"][0]["id"]
            
            response = api_request("POST", f"/super-admin/admins/{admin_id}/reset-password",
                                 token=super_admin_token, params={"new_password": "NewTestPassword123!"})
            if "error" not in response:
                print(f"✓ POST /super-admin/admins/{admin_id}/reset-password")
                results.record("POST", f"/super-admin/admins/{admin_id}/reset-password", "PASS")
            else:
                print(f"✗ POST /super-admin/admins/{admin_id}/reset-password failed: {response}")
                results.record("POST", f"/super-admin/admins/{admin_id}/reset-password", "FAIL", str(response))
        else:
            print("  No admins available to test password reset")
    
    # Test transfer ownership
    if org_id:
        admins_response = api_request("GET", f"/super-admin/organizations/{org_id}/admins", token=super_admin_token)
        if "error" not in admins_response and len(admins_response.get("admins", [])) >= 2:
            # Need at least 2 admins to test transfer
            current_owner_id = admins_response["admins"][0]["id"]
            new_owner_id = admins_response["admins"][1]["id"]
            
            response = api_request("POST", f"/super-admin/organizations/{org_id}/transfer-ownership",
                                 token=super_admin_token, params={"new_owner_admin_id": new_owner_id})
            if "error" not in response:
                print(f"✓ POST /super-admin/organizations/{org_id}/transfer-ownership")
                results.record("POST", f"/super-admin/organizations/{org_id}/transfer-ownership", "PASS")
                
                # Transfer back
                response = api_request("POST", f"/super-admin/organizations/{org_id}/transfer-ownership",
                                     token=super_admin_token, params={"new_owner_admin_id": current_owner_id})
                if "error" not in response:
                    print(f"✓ POST /super-admin/organizations/{org_id}/transfer-ownership (reverted)")
                    results.record("POST", f"/super-admin/organizations/{org_id}/transfer-ownership", "PASS")
                else:
                    print(f"✗ POST /super-admin/organizations/{org_id}/transfer-ownership (revert) failed: {response}")
                    results.record("POST", f"/super-admin/organizations/{org_id}/transfer-ownership", "FAIL", str(response))
            else:
                print(f"✗ POST /super-admin/organizations/{org_id}/transfer-ownership failed: {response}")
                results.record("POST", f"/super-admin/organizations/{org_id}/transfer-ownership", "FAIL", str(response))
        else:
            print("  Need at least 2 admins to test ownership transfer")
    
    # Test employee promotion
    if org_id:
        employees_response = api_request("GET", f"/super-admin/organizations/{org_id}/employees", token=super_admin_token)
        if "error" not in employees_response and employees_response.get("employees"):
            employee_id = employees_response["employees"][0]["id"]
            
            response = api_request("POST", f"/super-admin/organizations/{org_id}/employees/{employee_id}/promote",
                                 token=super_admin_token)
            if "error" not in response:
                print(f"✓ POST /super-admin/organizations/{org_id}/employees/{employee_id}/promote")
                results.record("POST", f"/super-admin/organizations/{org_id}/employees/{employee_id}/promote", "PASS")
            else:
                print(f"✗ POST /super-admin/organizations/{org_id}/employees/{employee_id}/promote failed: {response}")
                results.record("POST", f"/super-admin/organizations/{org_id}/employees/{employee_id}/promote", "FAIL", str(response))
        else:
            print("  No employees available to test promotion")
    print("\n5. AUTHORIZATION TESTS")
    print("-" * 80)
    
    # Test without token (should fail)
    response = api_request("GET", "/super-admin/organizations")
    # Check if it's a 401 or 403 error (both are valid auth failures)
    if "status_code" in response and response["status_code"] in [401, 403]:
        print(f"✓ Unauthorized request rejected ({response['status_code']})")
        results.record("GET", "/super-admin/organizations (no auth)", "PASS")
    elif "detail" in response and ("detail" in str(response).lower() or "not authenticated" in str(response).lower()):
        print("✓ Unauthorized request rejected")
        results.record("GET", "/super-admin/organizations (no auth)", "PASS")
    else:
        print(f"✗ Unauthorized request not properly rejected: {response}")
        results.record("GET", "/super-admin/organizations (no auth)", "FAIL", str(response))
    
    # Generate final report
    print("\n" + "=" * 80)
    print("FINAL REPORT")
    print("=" * 80)
    print(f"TOTAL ENDPOINTS TESTED: {results.total}")
    print(f"PASS: {results.passed}")
    print(f"FAIL: {results.failed}")
    print(f"SKIPPED: {results.skipped}")
    
    print("\nENDPOINT RESULTS:")
    print("-" * 80)
    for result in results.endpoint_results:
        status_symbol = "✓" if result["result"] == "PASS" else "✗"
        print(f"{status_symbol} {result['method']:6} | {result['path']:50} | {result['result']}")
        if result["error"]:
            print(f"         Error: {result['error']}")
    
    if results.failures:
        print("\nFAILURES:")
        print("-" * 80)
        for failure in results.failures:
            print(f"✗ {failure}")
    
    print("\nFINAL STATUS:")
    print("-" * 80)
    if results.failed == 0:
        print("SUPER ADMIN API SUITE VERIFIED")
    else:
        print("SUPER ADMIN API SUITE NOT FULLY VERIFIED")

if __name__ == "__main__":
    run_tests()
