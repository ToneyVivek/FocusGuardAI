"""
Password Reset Service

Handles employee password reset workflow with admin approval.
Multi-tenant security: requests are scoped to organization.
"""
import secrets
import hashlib
from datetime import datetime, timezone, timedelta
from typing import Optional
from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.models import (
    User,
    PasswordResetRequest,
    PasswordResetRequestStatus,
)
from app.services.audit import create_audit_log
from app.services.notification import NotificationHelpers
from app.core.security import get_password_hash


def create_password_reset_request(
    db: Session,
    user: User,
) -> PasswordResetRequest:
    """
    Creates a new password reset request for an employee.
    
    Implements duplicate request protection: prevents employees from creating
    unlimited pending requests.
    
    Also enforces 7-day cooldown after rejection.
    
    Args:
        db: Database session
        user: The authenticated user requesting the reset
        
    Returns:
        Created PasswordResetRequest instance
        
    Raises:
        HTTPException: If user already has a pending request or is within cooldown
    """
    # Check for existing pending request
    existing_request = (
        db.query(PasswordResetRequest)
        .filter(
            PasswordResetRequest.user_id == user.id,
            PasswordResetRequest.status == PasswordResetRequestStatus.PENDING,
        )
        .first()
    )
    
    if existing_request:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password reset request already pending.",
        )
    
    # Check for recent rejection (7-day cooldown)
    rejected_request = (
        db.query(PasswordResetRequest)
        .filter(
            PasswordResetRequest.user_id == user.id,
            PasswordResetRequest.status == PasswordResetRequestStatus.REJECTED,
            PasswordResetRequest.next_allowed_at.isnot(None)
        )
        .order_by(PasswordResetRequest.reviewed_at.desc())
        .first()
    )
    
    if rejected_request and rejected_request.next_allowed_at:
        now = datetime.now(timezone.utc)
        if now < rejected_request.next_allowed_at:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Password reset request rejected. You can request again after {rejected_request.next_allowed_at.strftime('%Y-%m-%d %H:%M:%S UTC')}.",
            )
    
    # Create new request
    reset_request = PasswordResetRequest(
        user_id=user.id,
        organization_id=user.organization_id,
        status=PasswordResetRequestStatus.PENDING,
    )
    
    db.add(reset_request)
    db.flush()
    
    # Create audit log
    create_audit_log(
        db=db,
        action="PASSWORD_RESET_REQUESTED",
        user_id=user.id,
        organization_id=user.organization_id,
        metadata={"request_id": reset_request.id},
    )
    
    # Notify organization admins about the password reset request
    if user.organization_id:
        # Get all admins in the organization
        admins = (
            db.query(User)
            .filter(
                User.organization_id == user.organization_id,
                User.role.in_(["ADMIN", "SUPER_ADMIN"]),
                User.is_active == True,
            )
            .all()
        )
        
        for admin in admins:
            NotificationHelpers.password_reset_request(
                db=db,
                admin_user_id=admin.id,
                requesting_user_name=user.full_name,
                requesting_user_id=user.id,
                organization_id=user.organization_id,
                reset_request_id=reset_request.id,
            )
    
    return reset_request


def get_user_reset_request_status(
    db: Session,
    user: User,
) -> Optional[PasswordResetRequest]:
    """
    Gets the most recent password reset request for a user.
    
    Args:
        db: Database session
        user: The authenticated user
        
    Returns:
        Most recent PasswordResetRequest or None
    """
    return (
        db.query(PasswordResetRequest)
        .filter(PasswordResetRequest.user_id == user.id)
        .order_by(PasswordResetRequest.requested_at.desc())
        .first()
    )


def get_organization_pending_requests(
    db: Session,
    organization_id: int,
    page: int = 1,
    limit: int = 50,
) -> tuple[list[PasswordResetRequest], int]:
    """
    Gets pending password reset requests for an organization.
    
    Multi-tenant security: only returns requests for the specified organization.
    
    Args:
        db: Database session
        organization_id: Organization ID
        page: Page number (1-indexed)
        limit: Items per page
        
    Returns:
        Tuple of (list of requests, total count)
    """
    from sqlalchemy.orm import joinedload
    
    query = (
        db.query(PasswordResetRequest)
        .options(joinedload(PasswordResetRequest.user), joinedload(PasswordResetRequest.reviewer))
        .filter(
            PasswordResetRequest.organization_id == organization_id,
            PasswordResetRequest.status == PasswordResetRequestStatus.PENDING,
        )
        .order_by(PasswordResetRequest.requested_at.desc())
    )
    
    total = query.count()
    requests = query.offset((page - 1) * limit).limit(limit).all()
    
    return requests, total


def get_organization_all_requests(
    db: Session,
    organization_id: int,
    page: int = 1,
    limit: int = 50,
) -> tuple[list[PasswordResetRequest], int]:
    """
    Gets all password reset requests for an organization (history view).
    
    Multi-tenant security: only returns requests for the specified organization.
    Includes all statuses: PENDING, APPROVED, REJECTED, USED, EXPIRED.
    
    Args:
        db: Database session
        organization_id: Organization ID
        page: Page number (1-indexed)
        limit: Items per page
        
    Returns:
        Tuple of (list of requests, total count)
    """
    from sqlalchemy.orm import joinedload
    
    query = (
        db.query(PasswordResetRequest)
        .options(joinedload(PasswordResetRequest.user), joinedload(PasswordResetRequest.reviewer))
        .filter(PasswordResetRequest.organization_id == organization_id)
        .order_by(PasswordResetRequest.requested_at.desc())
    )
    
    total = query.count()
    requests = query.offset((page - 1) * limit).limit(limit).all()
    
    return requests, total


def approve_password_reset_request(
    db: Session,
    request_id: int,
    admin_user: User,
    organization_id: int,
) -> PasswordResetRequest:
    """
    Approves a password reset request.
    
    Multi-tenant security: verifies request belongs to admin's organization.
    Generates secure reset token with expiration.
    
    Args:
        db: Database session
        request_id: Password reset request ID
        admin_user: The admin user approving the request
        organization_id: Admin's organization ID (for security check)
        
    Returns:
        Updated PasswordResetRequest instance
        
    Raises:
        HTTPException: If request not found, wrong organization, or invalid status
    """
    # Get request with security check
    reset_request = (
        db.query(PasswordResetRequest)
        .filter(PasswordResetRequest.id == request_id)
        .first()
    )
    
    if not reset_request:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Password reset request not found.",
        )
    
    # Multi-tenant security check
    if reset_request.organization_id != organization_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only approve requests from your organization.",
        )
    
    # Check status
    if reset_request.status != PasswordResetRequestStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot approve request with status: {reset_request.status}",
        )
    
    # Generate secure reset token
    reset_token = secrets.token_urlsafe(32)
    reset_token_hash = hashlib.sha256(reset_token.encode()).hexdigest()
    
    # Set expiration (24 hours from approval)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=24)
    
    # Update request
    reset_request.status = PasswordResetRequestStatus.APPROVED
    reset_request.reviewed_at = datetime.now(timezone.utc)
    reset_request.reviewed_by = admin_user.id
    reset_request.approved_at = datetime.now(timezone.utc)
    reset_request.expires_at = expires_at
    reset_request.reset_token_hash = reset_token_hash
    
    db.flush()
    
    # Create audit log
    create_audit_log(
        db=db,
        action="PASSWORD_RESET_APPROVED",
        user_id=admin_user.id,
        organization_id=organization_id,
        metadata={
            "request_id": request_id,
            "target_user_id": reset_request.user_id,
        },
    )
    
    # Notify the requesting user that their password reset was approved
    NotificationHelpers.password_reset_approved(
        db=db,
        user_id=reset_request.user_id,
        organization_id=organization_id,
    )
    
    return reset_request


def reject_password_reset_request(
    db: Session,
    request_id: int,
    admin_user: User,
    organization_id: int,
    reason: Optional[str] = None,
) -> PasswordResetRequest:
    """
    Rejects a password reset request.
    
    Multi-tenant security: verifies request belongs to admin's organization.
    
    Args:
        db: Database session
        request_id: Password reset request ID
        admin_user: The admin user rejecting the request
        organization_id: Admin's organization ID (for security check)
        reason: Optional rejection reason
        
    Returns:
        Updated PasswordResetRequest instance
        
    Raises:
        HTTPException: If request not found, wrong organization, or invalid status
    """
    # Get request with security check
    reset_request = (
        db.query(PasswordResetRequest)
        .filter(PasswordResetRequest.id == request_id)
        .first()
    )
    
    if not reset_request:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Password reset request not found.",
        )
    
    # Multi-tenant security check
    if reset_request.organization_id != organization_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only reject requests from your organization.",
        )
    
    # Check status
    if reset_request.status != PasswordResetRequestStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot reject request with status: {reset_request.status}",
        )
    
    # Update request
    reset_request.status = PasswordResetRequestStatus.REJECTED
    reset_request.reviewed_at = datetime.now(timezone.utc)
    reset_request.reviewed_by = admin_user.id
    reset_request.rejection_reason = reason
    # Set 7-day cooldown
    reset_request.next_allowed_at = datetime.now(timezone.utc) + timedelta(days=7)
    
    db.flush()
    
    # Create audit log
    create_audit_log(
        db=db,
        action="PASSWORD_RESET_REJECTED",
        user_id=admin_user.id,
        organization_id=organization_id,
        metadata={
            "request_id": request_id,
            "target_user_id": reset_request.user_id,
            "reason": reason,
        },
    )
    
    # Notify the requesting user that their password reset was rejected
    NotificationHelpers.password_reset_rejected(
        db=db,
        user_id=reset_request.user_id,
        organization_id=organization_id,
        rejection_reason=reason,
    )
    
    return reset_request


def change_password_with_reset(
    db: Session,
    user: User,
    new_password: str,
    request_id: int,
) -> PasswordResetRequest:
    """
    Changes user password using an approved reset request.
    
    Security checks:
    - User owns the request
    - Request status is APPROVED
    - Reset authorization has not expired
    - Reset authorization has not already been used
    
    Args:
        db: Database session
        user: The authenticated user
        new_password: New password
        request_id: Password reset request ID
        
    Returns:
        Updated PasswordResetRequest instance (marked as USED)
        
    Raises:
        HTTPException: If any security check fails
    """
    # Get request
    reset_request = (
        db.query(PasswordResetRequest)
        .filter(PasswordResetRequest.id == request_id)
        .first()
    )
    
    if not reset_request:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Password reset request not found.",
        )
    
    # Verify user owns the request
    if reset_request.user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only use your own password reset request.",
        )
    
    # Check status
    if reset_request.status != PasswordResetRequestStatus.APPROVED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot use request with status: {reset_request.status}",
        )
    
    # Check expiration
    if reset_request.expires_at and reset_request.expires_at < datetime.now(timezone.utc):
        # Mark as expired
        reset_request.status = PasswordResetRequestStatus.EXPIRED
        db.flush()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password reset authorization has expired.",
        )
    
    # Hash new password
    user.hashed_password = get_password_hash(new_password)
    
    # Mark request as used
    reset_request.status = PasswordResetRequestStatus.USED
    reset_request.reset_token_hash = None  # Clear token hash
    
    db.flush()
    
    # Revoke all refresh tokens for the user (session security)
    from app.services.refresh_token_service import refresh_token_service
    refresh_token_service.revoke_all_user_tokens(db, user)
    
    # Create audit log
    create_audit_log(
        db=db,
        action="PASSWORD_CHANGED",
        user_id=user.id,
        organization_id=user.organization_id,
        metadata={"request_id": request_id},
    )
    
    return reset_request


def mark_expired_requests(db: Session) -> int:
    """
    Marks expired approved requests as EXPIRED.
    
    This should be called periodically (e.g., via a background task).
    
    Args:
        db: Database session
        
    Returns:
        Number of requests marked as expired
    """
    now = datetime.now(timezone.utc)
    
    expired_requests = (
        db.query(PasswordResetRequest)
        .filter(
            PasswordResetRequest.status == PasswordResetRequestStatus.APPROVED,
            PasswordResetRequest.expires_at < now,
        )
        .all()
    )
    
    count = 0
    for request in expired_requests:
        request.status = PasswordResetRequestStatus.EXPIRED
        request.reset_token_hash = None
        count += 1
    
    if count > 0:
        db.flush()
    
    return count
