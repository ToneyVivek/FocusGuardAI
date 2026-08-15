from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.models import UserRole, OrganizationStatus, OrganizationRequestStatus


# ----------------- Pagination Schemas -----------------
class PaginatedResponse(BaseModel):
    """Generic paginated response schema."""
    items: list
    total: int
    page: int
    limit: int
    total_pages: int

    model_config = ConfigDict(from_attributes=True)


class OrganizationListResponse(PaginatedResponse):
    """Response schema for organization list with pagination."""
    items: list[dict]  # Will contain organization data with counts


class AdminListResponse(PaginatedResponse):
    """Response schema for admin list with pagination."""
    items: list[UserResponse]


class AuditLogListResponse(PaginatedResponse):
    """Response schema for audit log list with pagination."""
    items: list[dict]  # Will contain audit log data


class TopOrganizationsListResponse(PaginatedResponse):
    """Response schema for top organizations list with pagination."""
    items: list[dict]  # Will contain top organization data


class OrganizationRequestsListResponse(PaginatedResponse):
    """Response schema for organization requests list with pagination."""
    items: list[dict]  # Will contain organization request data


# ----------------- User Schemas -----------------
class AdminRegisterRequest(BaseModel):
    """Public bootstrap registration — first admin only. No role or organization_id accepted."""

    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=100)
    password: str = Field(..., min_length=8, description="Password must be at least 8 characters long")


class UserResponse(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    role: UserRole
    organization_id: Optional[int] = None
    organization: Optional[OrganizationSummary] = None
    is_active: bool
    created_at: datetime
    updated_at: datetime
    productivity_score: Optional[float] = None

    model_config = ConfigDict(from_attributes=True, exclude={'hashed_password'})


# ----------------- Token Schemas -----------------
class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenWithRefresh(BaseModel):
    """Response schema including both access and refresh tokens."""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                "refresh_token": "xK9mP2vQ8jR4nT6wY1zA5bC7dE3fG9hI2jK4lM6nO8pQ0rS2tU4vW6xY8zA0bC2",
                "token_type": "bearer",
            }
        }
    )


class TokenData(BaseModel):
    email: Optional[str] = None
    user_id: Optional[int] = None
    role: Optional[UserRole] = None


class RefreshTokenRequest(BaseModel):
    """Request schema for token refresh."""
    refresh_token: str = Field(..., description="Refresh token to exchange for new access token")

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "refresh_token": "xK9mP2vQ8jR4nT6wY1zA5bC7dE3fG9hI2jK4lM6nO8pQ0rS2tU4vW6xY8zA0bC2",
            }
        }
    )


class LogoutRequest(BaseModel):
    """Request schema for logout."""
    refresh_token: Optional[str] = Field(None, description="Refresh token to revoke (optional)")

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "refresh_token": "xK9mP2vQ8jR4nT6wY1zA5bC7dE3fG9hI2jK4lM6nO8pQ0rS2tU4vW6xY8zA0bC2",
            }
        }
    )


# ----------------- Organization Schemas -----------------
class OrganizationCreate(BaseModel):
    organization_name: str = Field(..., min_length=2, max_length=100)
    industry: Optional[str] = Field(None, max_length=100)
    address: Optional[str] = Field(None, max_length=500)
    timezone: Optional[str] = Field(None, max_length=50)


class OrganizationSummary(BaseModel):
    """Minimal organization summary for nested responses."""
    id: int
    name: str

    model_config = ConfigDict(from_attributes=True)


class OrganizationResponse(BaseModel):
    id: int
    organization_name: str
    industry: Optional[str] = None
    address: Optional[str] = None
    timezone: Optional[str] = None
    status: OrganizationStatus
    owner_admin_id: Optional[int] = None
    owner_admin_name: Optional[str] = None
    owner_admin_email: Optional[str] = None
    admin_count: int = 0
    employee_count: int = 0
    created_at: datetime
    updated_at: datetime
    is_deleted: bool

    model_config = ConfigDict(from_attributes=True)


# ----------------- Invitation Schemas -----------------
class InvitationCreate(BaseModel):
    email: EmailStr


class InvitationResponse(BaseModel):
    """Public invitation response — token is never exposed (delivered via email only)."""

    id: int
    email: str  # Use str instead of EmailStr to allow .test domains for testing
    organization_id: int
    invited_by: int
    expires_at: datetime
    is_used: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class OnboardingSetup(BaseModel):
    token: str
    full_name: str = Field(..., min_length=2, max_length=100)
    password: str = Field(..., min_length=8, description="Password must be at least 8 characters long")


# ----------------- Employee Management Schemas -----------------
class EmployeeListResponse(PaginatedResponse):
    """Response schema for employee list with pagination info."""
    items: list[UserResponse]


class OrganizationMemberWithStats(BaseModel):
    """Organization member with analytics stats for organization reports."""
    id: int
    email: EmailStr
    full_name: str
    role: UserRole
    organization_id: Optional[int] = None
    organization: Optional[OrganizationSummary] = None
    is_active: bool
    created_at: datetime
    updated_at: datetime
    # Analytics stats (optional - may be null if no activity data)
    focus_score: Optional[float] = None
    productivity_score: Optional[float] = None
    total_reports: int = 0

    model_config = ConfigDict(from_attributes=True, exclude={'hashed_password'})


class OrganizationMembersListResponse(PaginatedResponse):
    """Response schema for organization members list with pagination info."""
    items: list[OrganizationMemberWithStats]


class EmployeeStatusUpdate(BaseModel):
    """Response schema for employee status toggle."""
    id: int
    email: EmailStr
    full_name: str


class AdminStatusUpdate(BaseModel):
    """Request schema for admin status update."""
    is_active: bool


class InvitationListResponse(BaseModel):
    """Response schema for invitation list with pagination info."""
    invitations: list[InvitationResponse]
    total: int
    limit: int
    offset: int

    model_config = ConfigDict(from_attributes=True)


# ----------------- Organization Request Schemas -----------------
class OrganizationRequestCreate(BaseModel):
    """Public schema for submitting an organization request."""
    organization_name: str = Field(..., min_length=2, max_length=100)
    industry: Optional[str] = Field(None, max_length=100)
    address: Optional[str] = Field(None, max_length=500)
    timezone: Optional[str] = Field(None, max_length=50)
    requester_full_name: str = Field(..., min_length=2, max_length=100)
    requester_email: EmailStr


class OrganizationRequestResponse(BaseModel):
    """Response schema for organization request."""
    id: int
    organization_name: str
    industry: Optional[str] = None
    address: Optional[str] = None
    timezone: Optional[str] = None
    requester_full_name: str
    requester_email: str
    status: OrganizationRequestStatus
    rejection_reason: Optional[str] = None
    reviewed_by: Optional[int] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class OrganizationRequestReject(BaseModel):
    """Schema for rejecting an organization request."""
    reason: str = Field(..., min_length=5, max_length=500, description="Reason for rejection")


class OrganizationRequestListResponse(BaseModel):
    """Response schema for organization request list."""
    requests: list[OrganizationRequestResponse]
    total: int
    limit: int
    offset: int


class InvitationValidationResponse(BaseModel):
    """Response schema for invitation validation."""
    valid: bool
    email: str
    role: UserRole
    organization_name: str
    expires_at: datetime


# ----------------- Organization Request Schemas -----------------
