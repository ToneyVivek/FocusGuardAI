"""
Password Reset Routes

Handles employee password reset workflow with admin approval.
Multi-tenant security: all operations are scoped to organization.
"""
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session

from app.dependencies.deps import get_current_user, get_db
from app.middleware.rate_limit import limiter
from app.models.models import User, UserRole
from app.schemas.schemas import (
    PasswordResetRequestCreate,
    PasswordResetRequestResponse,
    PasswordResetRequestListResponse,
    PasswordResetApprove,
    PasswordResetReject,
    PasswordResetChange,
)
from app.services.password_reset import (
    create_password_reset_request,
    get_user_reset_request_status,
    get_organization_pending_requests,
    get_organization_all_requests,
    approve_password_reset_request,
    reject_password_reset_request,
    change_password_with_reset,
)

router = APIRouter(prefix="/password-reset", tags=["Password Reset"])


@router.post("/request", response_model=PasswordResetRequestResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("3/hour")
def request_password_reset(
    request_in: PasswordResetRequestCreate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Request a password reset (employee and admin only).
    
    Creates a password reset request that must be approved by an organization admin.
    Implements duplicate request protection: users cannot create unlimited pending requests.
    """
    # Only employees and admins can request password resets
    if current_user.role not in [UserRole.EMPLOYEE, UserRole.ADMIN]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only employees and admins can request password resets.",
        )
    
    # User must belong to an organization
    if not current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must belong to an organization to request a password reset.",
        )
    
    reset_request = create_password_reset_request(db, current_user)
    db.commit()
    
    return reset_request


@router.get("/my-request", response_model=PasswordResetRequestResponse)
def get_my_reset_request(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Get the current user's password reset request status.
    
    Returns the most recent password reset request for the authenticated user.
    """
    reset_request = get_user_reset_request_status(db, current_user)
    
    if not reset_request:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No password reset request found.",
        )
    
    return reset_request


@router.get("/admin/requests", response_model=PasswordResetRequestListResponse)
def get_pending_requests(
    page: int = 1,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Get pending password reset requests (admin only).
    
    Multi-tenant security: only returns requests for the admin's organization.
    """
    # Only admins can view pending requests
    if current_user.role not in [UserRole.ADMIN, UserRole.SUPER_ADMIN]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can view password reset requests.",
        )
    
    # Admin must belong to an organization
    if not current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must belong to an organization to view password reset requests.",
        )
    
    requests, total = get_organization_pending_requests(
        db, current_user.organization_id, page, limit
    )
    
    total_pages = (total + limit - 1) // limit
    
    return PasswordResetRequestListResponse(
        items=requests,
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages,
    )


@router.get("/admin/requests/all", response_model=PasswordResetRequestListResponse)
def get_all_requests(
    page: int = 1,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Get all password reset requests for history view (admin only).
    
    Multi-tenant security: only returns requests for the admin's organization.
    Includes all statuses: PENDING, APPROVED, REJECTED, USED, EXPIRED.
    """
    # Only admins can view all requests
    if current_user.role not in [UserRole.ADMIN, UserRole.SUPER_ADMIN]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can view password reset requests.",
        )
    
    # Admin must belong to an organization
    if not current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must belong to an organization to view password reset requests.",
        )
    
    requests, total = get_organization_all_requests(
        db, current_user.organization_id, page, limit
    )
    
    total_pages = (total + limit - 1) // limit
    
    return PasswordResetRequestListResponse(
        items=requests,
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages,
    )


@router.post("/admin/{request_id}/approve", response_model=PasswordResetRequestResponse)
@limiter.limit("20/minute")
def approve_reset_request(
    request_id: int,
    approve_in: PasswordResetApprove,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Approve a password reset request (admin only).
    
    Multi-tenant security: admins can only approve requests from their organization.
    Generates a secure reset token with 24-hour expiration.
    """
    # Only admins can approve requests
    if current_user.role not in [UserRole.ADMIN, UserRole.SUPER_ADMIN]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can approve password reset requests.",
        )
    
    # Admin must belong to an organization
    if not current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must belong to an organization to approve password reset requests.",
        )
    
    reset_request = approve_password_reset_request(
        db, request_id, current_user, current_user.organization_id
    )
    db.commit()
    
    return reset_request


@router.post("/admin/{request_id}/reject", response_model=PasswordResetRequestResponse)
@limiter.limit("20/minute")
def reject_reset_request(
    request_id: int,
    reject_in: PasswordResetReject,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Reject a password reset request (admin only).
    
    Multi-tenant security: admins can only reject requests from their organization.
    """
    # Only admins can reject requests
    if current_user.role not in [UserRole.ADMIN, UserRole.SUPER_ADMIN]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can reject password reset requests.",
        )
    
    # Admin must belong to an organization
    if not current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must belong to an organization to reject password reset requests.",
        )
    
    reset_request = reject_password_reset_request(
        db, request_id, current_user, current_user.organization_id, reject_in.reason
    )
    db.commit()
    
    return reset_request


@router.post("/change-password")
@limiter.limit("5/hour")
def change_password(
    password_in: PasswordResetChange,
    request_id: int,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Change password using an approved reset request.
    
    Security checks:
    - User owns the request
    - Request status is APPROVED
    - Reset authorization has not expired
    - Reset authorization has not already been used
    
    Also invalidates all existing refresh tokens for the user (session security).
    """
    # Validate password match
    if password_in.new_password != password_in.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Passwords do not match.",
        )
    
    reset_request = change_password_with_reset(
        db, current_user, password_in.new_password, request_id
    )
    db.commit()
    
    return {"message": "Password changed successfully"}
