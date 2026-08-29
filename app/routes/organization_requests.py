"""
Organization Request Routes
Public endpoint for organization requests and Super Admin management
"""
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.dependencies.deps import get_db, get_current_super_admin
from app.models.models import User, Organization, OrganizationRequest, OrganizationRequestStatus, UserRole
from app.schemas.schemas import (
    OrganizationRequestCreate,
    OrganizationRequestResponse,
    OrganizationRequestReject,
    OrganizationRequestListResponse,
    PaginatedResponse,
)

router = APIRouter(prefix="/organization-requests", tags=["Organization Requests"])


@router.post("", response_model=OrganizationRequestResponse, status_code=status.HTTP_201_CREATED)
def create_organization_request(
    request_data: OrganizationRequestCreate,
    db: Session = Depends(get_db),
):
    """
    Public endpoint for submitting an organization request.
    No authentication required - for future landing page integration.
    """
    from app.core.string_utils import normalize_email
    from app.services.notification import NotificationHelpers
    from app.models.models import UserRole
    
    normalized_email = normalize_email(request_data.requester_email)
    
    # Check if email is already associated with an existing organization/user
    existing_user = db.query(User).filter(
        User.email == normalized_email,
        User.is_deleted == False
    ).first()
    
    if existing_user and existing_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This email is already associated with an existing organization. Please use another email address."
        )
    
    # Check for duplicate pending requests with same organization name
    duplicate_org_name = db.query(OrganizationRequest).filter(
        func.lower(OrganizationRequest.organization_name) == request_data.organization_name.lower(),
        OrganizationRequest.status == OrganizationRequestStatus.PENDING
    ).first()
    
    if duplicate_org_name:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Organization name already exists. Please try another name."
        )
    
    # Check for duplicate pending requests from same email
    duplicate_email = db.query(OrganizationRequest).filter(
        OrganizationRequest.requester_email == normalized_email,
        OrganizationRequest.status == OrganizationRequestStatus.PENDING
    ).first()
    
    if duplicate_email:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You already have a pending organization request"
        )
    
    # Check if organization with this name already exists
    existing_org = db.query(Organization).filter(
        func.lower(Organization.organization_name) == request_data.organization_name.lower(),
        Organization.is_deleted == False
    ).first()
    
    if existing_org:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Organization name already exists. Please try another name."
        )
    
    # Create organization request
    new_request = OrganizationRequest(
        organization_name=request_data.organization_name,
        industry=request_data.industry,
        address=request_data.address,
        timezone=request_data.timezone,
        requester_full_name=request_data.requester_full_name,
        requester_email=normalized_email,
        status=OrganizationRequestStatus.PENDING,
    )
    
    db.add(new_request)
    db.commit()
    db.refresh(new_request)
    
    # Create notifications for all Super Admins
    super_admins = db.query(User).filter(
        User.role == UserRole.SUPER_ADMIN,
        User.is_deleted == False
    ).all()
    
    for super_admin in super_admins:
        try:
            NotificationHelpers.organization_request(
                db=db,
                super_admin_user_id=super_admin.id,
                requester_name=request_data.requester_full_name,
                organization_name=request_data.organization_name,
                request_id=new_request.id,
            )
        except Exception as e:
            # Log error but don't fail the request creation
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"Failed to create notification for Super Admin {super_admin.id}: {e}")
            # Rollback to reset session state after notification failure
            db.rollback()
    
    # Log audit action
    _log_audit(
        db=db,
        user_id=None,
        organization_id=None,
        action="ORGANIZATION_REQUEST_CREATED",
        metadata={
            "request_id": new_request.id,
            "organization_name": new_request.organization_name,
            "requester_email": new_request.requester_email
        }
    )
    
    return new_request


@router.get("", response_model=PaginatedResponse)
def list_organization_requests(
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    limit: int = Query(10, ge=1, le=100, description="Items per page"),
    status_filter: Optional[OrganizationRequestStatus] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    List all organization requests with optional filters (Super Admin only).
    Uses 1-based pagination with 10 items per page.
    """
    query = db.query(OrganizationRequest)
    
    if status_filter:
        query = query.filter(OrganizationRequest.status == status_filter)
    
    if search:
        search_term = f"%{search}%"
        query = query.filter(
            (OrganizationRequest.organization_name.ilike(search_term)) |
            (OrganizationRequest.requester_full_name.ilike(search_term)) |
            (OrganizationRequest.requester_email.ilike(search_term))
        )
    
    # Get total count
    total = query.count()
    
    # Calculate pagination
    offset = (page - 1) * limit
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    
    requests = query.order_by(OrganizationRequest.created_at.desc()).offset(offset).limit(limit).all()
    
    # Convert to dict items
    items = []
    for req in requests:
        items.append({
            "id": req.id,
            "organization_name": req.organization_name,
            "industry": req.industry,
            "address": req.address,
            "timezone": req.timezone,
            "requester_full_name": req.requester_full_name,
            "requester_email": req.requester_email,
            "status": req.status,
            "rejection_reason": req.rejection_reason,
            "reviewed_by": req.reviewed_by,
            "reviewed_at": req.reviewed_at,
            "created_at": req.created_at,
            "updated_at": req.updated_at
        })
    
    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages
    )


@router.get("/{request_id}", response_model=OrganizationRequestResponse)
def get_organization_request(
    request_id: int,
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Get organization request details by ID (Super Admin only).
    """
    request = db.query(OrganizationRequest).filter(OrganizationRequest.id == request_id).first()
    if not request:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization request not found"
        )
    return request


@router.post("/{request_id}/approve")
def approve_organization_request(
    request_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Approve an organization request (Super Admin only).
    Creates the organization and sends an admin invitation to the requester.
    """
    from app.services.invitation import create_user_invitation
    from app.models.models import OrganizationStatus
    
    # Get the request
    org_request = db.query(OrganizationRequest).filter(OrganizationRequest.id == request_id).first()
    if not org_request:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization request not found"
        )
    
    # Verify request is pending
    if org_request.status != OrganizationRequestStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Request is {org_request.status} and cannot be approved"
        )
    
    # Check if organization with this name already exists (duplicate protection)
    existing_org = db.query(Organization).filter(
        func.lower(Organization.organization_name) == org_request.organization_name.lower(),
        Organization.is_deleted == False
    ).first()
    
    if existing_org:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An organization with this name already exists"
        )
    
    try:
        # Create organization with PENDING status
        new_organization = Organization(
            organization_name=org_request.organization_name,
            industry=org_request.industry,
            address=org_request.address,
            timezone=org_request.timezone,
            status=OrganizationStatus.PENDING,
            # owner_admin_id NOT set yet - will be set when admin completes setup
        )
        db.add(new_organization)
        db.flush()
        db.refresh(new_organization)
        
        # Create ADMIN invitation using existing invitation service
        # Note: Super Admin bypasses tenant access check since they don't belong to an organization
        invitation = create_user_invitation(
            db=db,
            email=org_request.requester_email,
            organization_id=new_organization.id,
            invited_by_id=current_super_admin.id,
            background_tasks=background_tasks,
            role="ADMIN",
        )
        
        # Update request status
        org_request.status = OrganizationRequestStatus.APPROVED
        org_request.reviewed_by = current_super_admin.id
        org_request.reviewed_at = datetime.now(timezone.utc)
        db.add(org_request)
        
        db.commit()
        
        # Log audit action
        _log_audit(
            db=db,
            user_id=current_super_admin.id,
            organization_id=new_organization.id,
            action="ORGANIZATION_REQUEST_APPROVED",
            metadata={
                "request_id": org_request.id,
                "organization_name": org_request.organization_name,
                "requester_email": org_request.requester_email,
                "organization_id": new_organization.id
            }
        )
        
        return {
            "message": "Organization request approved successfully",
            "organization_id": new_organization.id,
            "invitation_sent": True
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to approve request: {str(e)}"
        )


@router.post("/{request_id}/reject")
def reject_organization_request(
    request_id: int,
    rejection_data: OrganizationRequestReject,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Reject an organization request (Super Admin only).
    Sends rejection email to requester.
    """
    import logging
    logger = logging.getLogger(__name__)
    from app.services.email import send_organization_request_rejection_email
    
    logger.info("[ORG REJECTION] Reject request received | request_id=%s", request_id)
    
    # Get the request
    org_request = db.query(OrganizationRequest).filter(OrganizationRequest.id == request_id).first()
    if not org_request:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization request not found"
        )
    
    # Verify request is pending
    if org_request.status != OrganizationRequestStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Request is {org_request.status} and cannot be rejected"
        )
    
    logger.info(
        "[ORG REJECTION] Request details | request_id=%s | email=%s | org_name=%s | reason=%s",
        org_request.id,
        org_request.requester_email,
        org_request.organization_name,
        rejection_data.reason
    )
    
    # Update request status
    org_request.status = OrganizationRequestStatus.REJECTED
    org_request.rejection_reason = rejection_data.reason
    org_request.reviewed_by = current_super_admin.id
    org_request.reviewed_at = datetime.now(timezone.utc)
    
    db.commit()
    logger.info("[ORG REJECTION] Request committed successfully | request_id=%s", org_request.id)
    
    # Send rejection email in background task
    logger.info(
        "[ORG REJECTION] Scheduling rejection email for %s",
        org_request.requester_email
    )
    background_tasks.add_task(
        send_organization_request_rejection_email,
        to_email=org_request.requester_email,
        requester_name=org_request.requester_full_name,
        organization_name=org_request.organization_name,
        rejection_reason=rejection_data.reason,
    )
    
    # Log audit action
    _log_audit(
        db=db,
        user_id=current_super_admin.id,
        organization_id=None,
        action="ORGANIZATION_REQUEST_REJECTED",
        metadata={
            "request_id": org_request.id,
            "organization_name": org_request.organization_name,
            "requester_email": org_request.requester_email,
            "rejection_reason": rejection_data.reason
        }
    )
    
    return {
        "message": "Organization request rejected successfully"
    }


def _log_audit(db: Session, user_id: Optional[int], organization_id: Optional[int], action: str, metadata: dict):
    """Helper function to log audit actions."""
    from app.services.audit import create_audit_log
    import json
    
    try:
        create_audit_log(
            db=db,
            action=action,
            user_id=user_id,
            organization_id=organization_id,
            metadata=metadata
        )
        db.commit()
    except Exception as e:
        import logging
        logger = logging.getLogger(__name__)
        logger.error(f"Failed to create audit log for {action}: {e}")
