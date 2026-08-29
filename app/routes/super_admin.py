"""
Super Admin Routes
Endpoints for platform-wide administration accessible only by SUPER_ADMIN role
"""
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, BackgroundTasks, Body, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.dependencies.deps import get_db, get_current_super_admin
from app.models.models import User, Organization, OrganizationStatus, UserRole, Invitation, OrganizationRequest
from app.schemas.schemas import OrganizationCreate, OrganizationResponse, OrganizationListResponse, AdminListResponse, AuditLogListResponse, AdminStatusUpdate

router = APIRouter(prefix="/super-admin", tags=["Super Admin"])


@router.post("/organizations", response_model=OrganizationResponse)
def create_organization(
    organization_data: OrganizationCreate,
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Create a new organization (Super Admin only).
    
    Organization starts in PENDING status until admin accepts invitation.
    """
    # Check if organization name already exists
    existing_org = db.query(Organization).filter(
        Organization.organization_name == organization_data.organization_name
    ).first()
    if existing_org:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Organization with this name already exists"
        )
    
    # Create organization
    new_organization = Organization(
        organization_name=organization_data.organization_name,
        industry=organization_data.industry,
        address=organization_data.address,
        timezone=organization_data.timezone,
        status=OrganizationStatus.PENDING,
    )
    db.add(new_organization)
    db.commit()
    db.refresh(new_organization)
    
    # Log audit action
    _log_audit(
        db=db,
        user_id=current_super_admin.id,
        organization_id=new_organization.id,
        action="ORGANIZATION_CREATED",
        metadata=f"Created organization: {new_organization.organization_name}"
    )
    
    return new_organization


@router.get("/organizations", response_model=OrganizationListResponse)
def list_organizations(
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    limit: int = Query(10, ge=1, le=100, description="Items per page"),
    status_filter: Optional[OrganizationStatus] = Query(None),
    search: Optional[str] = Query(None, description="Search by organization name"),
    sort_by: Optional[str] = Query(None, description="Sort by: 'user_count_asc', 'user_count_desc'"),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    List all organizations with optional status filter and search (Super Admin only).
    Includes admin and employee counts for each organization.
    Uses 1-based pagination.
    """
    query = db.query(Organization)
    
    if status_filter:
        query = query.filter(Organization.status == status_filter)
    
    if search:
        query = query.filter(Organization.organization_name.ilike(f"%{search}%"))
    
    # Get total count
    total = query.count()
    
    # Calculate pagination
    offset = (page - 1) * limit
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    
    # Apply sorting
    if sort_by == 'user_count_desc':
        # Sort by total users (admins + employees) descending
        # Use a subquery to calculate user count for sorting
        from sqlalchemy import case, literal_column
        
        user_count_subquery = db.query(
            User.organization_id,
            func.count(User.id).label('user_count')
        ).filter(
            User.is_deleted == False
        ).group_by(User.organization_id).subquery()
        
        query = query.outerjoin(
            user_count_subquery,
            Organization.id == user_count_subquery.c.organization_id
        ).order_by(
            func.coalesce(user_count_subquery.c.user_count, 0).desc(),
            Organization.created_at.desc()
        )
    elif sort_by == 'user_count_asc':
        # Sort by total users (admins + employees) ascending
        user_count_subquery = db.query(
            User.organization_id,
            func.count(User.id).label('user_count')
        ).filter(
            User.is_deleted == False
        ).group_by(User.organization_id).subquery()
        
        query = query.outerjoin(
            user_count_subquery,
            Organization.id == user_count_subquery.c.organization_id
        ).order_by(
            func.coalesce(user_count_subquery.c.user_count, 0).asc(),
            Organization.created_at.desc()
        )
    else:
        # Default sort by created_at descending
        query = query.order_by(Organization.created_at.desc())
    
    organizations = query.offset(offset).limit(limit).all()
    
    # Add admin and employee counts to each organization
    items = []
    for org in organizations:
        admin_count = db.query(User).filter(
            User.organization_id == org.id,
            User.role == UserRole.ADMIN,
            User.is_deleted == False
        ).count()
        
        employee_count = db.query(User).filter(
            User.organization_id == org.id,
            User.role == UserRole.EMPLOYEE,
            User.is_deleted == False
        ).count()
        
        org_dict = {
            "id": org.id,
            "organization_name": org.organization_name,
            "industry": org.industry,
            "address": org.address,
            "timezone": org.timezone,
            "status": org.status,
            "owner_admin_id": org.owner_admin_id,
            "admin_count": admin_count,
            "employee_count": employee_count,
            "created_at": org.created_at,
            "updated_at": org.updated_at,
            "is_deleted": org.is_deleted
        }
        items.append(org_dict)
    
    return OrganizationListResponse(
        items=items,
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages
    )


@router.get("/organizations/{org_id}", response_model=OrganizationResponse)
def get_organization(
    org_id: int,
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Get organization details by ID (Super Admin only).
    Includes owner information if available.
    """
    organization = db.query(Organization).filter(Organization.id == org_id).first()
    if not organization:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found"
        )
    
    # Fetch owner information if owner_admin_id is set
    owner_admin_name = None
    owner_admin_email = None
    if organization.owner_admin_id:
        owner = db.query(User).filter(
            User.id == organization.owner_admin_id,
            User.is_deleted == False
        ).first()
        if owner:
            owner_admin_name = owner.full_name
            owner_admin_email = owner.email
    
    # Calculate admin and employee counts
    admin_count = db.query(User).filter(
        User.organization_id == organization.id,
        User.role == UserRole.ADMIN,
        User.is_deleted == False
    ).count()
    
    employee_count = db.query(User).filter(
        User.organization_id == organization.id,
        User.role == UserRole.EMPLOYEE,
        User.is_deleted == False
    ).count()
    
    # Build response with owner information and counts
    org_dict = {
        "id": organization.id,
        "organization_name": organization.organization_name,
        "industry": organization.industry,
        "address": organization.address,
        "timezone": organization.timezone,
        "status": organization.status,
        "owner_admin_id": organization.owner_admin_id,
        "owner_admin_name": owner_admin_name,
        "owner_admin_email": owner_admin_email,
        "admin_count": admin_count,
        "employee_count": employee_count,
        "created_at": organization.created_at,
        "updated_at": organization.updated_at,
        "is_deleted": organization.is_deleted
    }
    
    return org_dict


@router.patch("/organizations/{org_id}/status")
def archive_organization(
    org_id: int,
    new_status: OrganizationStatus = Query(..., description="New status (e.g., ARCHIVED)"),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Update organization status including archiving (Super Admin only).
    Use ARCHIVED status instead of deleting organizations.
    """
    organization = db.query(Organization).filter(Organization.id == org_id).first()
    if not organization:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found"
        )
    
    old_status = organization.status
    organization.status = new_status
    db.commit()
    
    # Log audit action
    _log_audit(
        db=db,
        user_id=current_super_admin.id,
        organization_id=org_id,
        action="ORGANIZATION_STATUS_UPDATED",
        metadata=f"Status changed from {old_status} to {new_status}"
    )
    
    return {"message": "Organization status updated successfully", "status": new_status}


@router.post("/organizations/{org_id}/admins")
def invite_organization_admin(
    org_id: int,
    background_tasks: BackgroundTasks,
    email: str = Query(..., description="Admin email address"),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Invite an admin to manage an organization (Super Admin only).
    Reuses the existing invitation service with role=ADMIN.
    """
    from app.services.invitation import create_user_invitation
    from app.models.models import UserRole
    
    organization = db.query(Organization).filter(Organization.id == org_id).first()
    if not organization:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found"
        )
    
    # Reuse the existing invitation service with ADMIN role
    # Note: Super Admin bypasses tenant access check since they don't belong to an organization
    invitation = create_user_invitation(
        db=db,
        email=email,
        organization_id=org_id,
        invited_by_id=current_super_admin.id,
        background_tasks=background_tasks,
        role="ADMIN",
    )
    
    return {
        "message": "Admin invitation sent successfully",
        "invitation_token": invitation.invitation_token,
        "expires_at": invitation.expires_at
    }


@router.get("/organizations/{org_id}/admins", response_model=AdminListResponse)
def list_organization_admins(
    org_id: int,
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    limit: int = Query(10, ge=1, le=100, description="Items per page"),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    List all admins in a specific organization (Super Admin only).
    Returns only ADMIN users belonging to the organization.
    Excludes deleted users and never returns hashed_password.
    Uses 1-based pagination.
    """
    from app.schemas.schemas import UserResponse
    
    organization = db.query(Organization).filter(Organization.id == org_id).first()
    if not organization:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found"
        )
    
    # Build query
    query = db.query(User).filter(
        User.organization_id == org_id,
        User.role == UserRole.ADMIN,
        User.is_deleted == False
    )
    
    # Get total count
    total = query.count()
    
    # Calculate pagination
    offset = (page - 1) * limit
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    
    admins = query.offset(offset).limit(limit).all()
    
    # Use UserResponse schema to exclude hashed_password
    items = [UserResponse.model_validate(admin) for admin in admins]
    
    return AdminListResponse(
        items=items,
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages
    )


@router.get("/organizations/{org_id}/employees", response_model=AdminListResponse)
def list_organization_employees(
    org_id: int,
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    limit: int = Query(10, ge=1, le=100, description="Items per page"),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    List all employees in an organization (Super Admin only).
    Uses 1-based pagination.
    """
    from app.schemas.schemas import UserResponse
    
    organization = db.query(Organization).filter(Organization.id == org_id).first()
    if not organization:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found"
        )
    
    # Build query
    query = db.query(User).filter(
        User.organization_id == org_id,
        User.role == UserRole.EMPLOYEE,
        User.is_deleted == False
    )
    
    # Get total count
    total = query.count()
    
    # Calculate pagination
    offset = (page - 1) * limit
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    
    employees = query.offset(offset).limit(limit).all()
    
    # Use UserResponse schema to exclude hashed_password
    items = [UserResponse.model_validate(emp) for emp in employees]
    
    return AdminListResponse(
        items=items,
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages
    )


# ==================== Admin Management ====================

@router.get("/admins", response_model=AdminListResponse)
def list_all_admins(
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    limit: int = Query(9, ge=1, le=100, description="Items per page (9 for org selector)"),
    org_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    List all organization admins across all organizations (Super Admin only).
    Returns admin data without password hashes.
    Uses 1-based pagination with 9 per page for organization selector.
    """
    from app.schemas.schemas import UserResponse
    
    query = db.query(User).filter(User.role == UserRole.ADMIN, User.is_deleted == False)
    
    if org_id:
        query = query.filter(User.organization_id == org_id)
    
    # Get total count
    total = query.count()
    
    # Calculate pagination
    offset = (page - 1) * limit
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    
    admins = query.offset(offset).limit(limit).all()
    
    # Use UserResponse schema to exclude hashed_password
    items = [UserResponse.model_validate(admin) for admin in admins]
    
    return AdminListResponse(
        items=items,
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages
    )


@router.put("/admins/{admin_id}/status")
def update_admin_status(
    admin_id: int,
    status_update: AdminStatusUpdate = Body(...),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Activate or deactivate an admin (Super Admin only).
    """
    admin = db.query(User).filter(User.id == admin_id, User.role == UserRole.ADMIN).first()
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Admin not found"
        )
    
    admin.is_active = status_update.is_active
    db.commit()
    
    action = "ADMIN_ACTIVATED" if status_update.is_active else "ADMIN_DEACTIVATED"
    _log_audit(
        db=db,
        user_id=current_super_admin.id,
        organization_id=admin.organization_id,
        action=action,
        metadata=f"Admin {admin.email} status changed to {status_update.is_active}"
    )
    
    return {"message": f"Admin {'activated' if status_update.is_active else 'deactivated'} successfully"}


@router.post("/admins/{admin_id}/reset-password")
def reset_admin_password(
    admin_id: int,
    request_data: dict = Body(...),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Reset an admin's password (Super Admin only).
    Only resets ADMIN role users, not SUPER_ADMIN or EMPLOYEE.
    """
    from app.core.security import get_password_hash
    
    new_password = request_data.get("new_password")
    if not new_password or len(new_password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters long"
        )
    
    # Verify target is an ADMIN (not SUPER_ADMIN or EMPLOYEE)
    admin = db.query(User).filter(User.id == admin_id, User.role == UserRole.ADMIN).first()
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Admin not found"
        )
    
    # Verify admin belongs to an organization
    if admin.organization_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Admin must belong to an organization"
        )
    
    # Hash the new password using existing security utility
    admin.hashed_password = get_password_hash(new_password)
    
    try:
        db.commit()
        
        _log_audit(
            db=db,
            user_id=current_super_admin.id,
            organization_id=admin.organization_id,
            action="ADMIN_PASSWORD_RESET",
            metadata=f"Password reset for admin: {admin.email}"
        )
        
        return {"message": "Admin password reset successfully"}
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to reset password"
        )


@router.post("/organizations/{org_id}/transfer-ownership")
def transfer_organization_ownership(
    org_id: int,
    new_owner_admin_id: int = Query(...),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Transfer organization ownership to another admin (Super Admin only).
    Uses admin_id instead of email for better UX.
    """
    # Get the organization
    organization = db.query(Organization).filter(Organization.id == org_id).first()
    if not organization:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found"
        )
    
    # Get current owner
    current_owner = None
    if organization.owner_admin_id:
        current_owner = db.query(User).filter(
            User.id == organization.owner_admin_id,
            User.is_deleted == False
        ).first()
    
    # Validate new owner
    new_owner = db.query(User).filter(
        User.id == new_owner_admin_id,
        User.is_deleted == False
    ).first()
    
    if not new_owner:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Admin not found"
        )
    
    if new_owner.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User is not an admin"
        )
    
    if new_owner.organization_id != org_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Admin belongs to another organization"
        )
    
    if not new_owner.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Admin is inactive"
        )
    
    if current_owner and new_owner.id == current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot transfer ownership to the current owner"
        )
    
    # Transfer ownership
    organization.owner_admin_id = new_owner.id
    
    try:
        db.commit()
        
        _log_audit(
            db=db,
            user_id=current_super_admin.id,
            organization_id=org_id,
            action="ORGANIZATION_OWNERSHIP_TRANSFERRED",
            metadata=f"Transferred ownership from {current_owner.email if current_owner else 'None'} to {new_owner.email}"
        )
        
        return {"message": "Organization ownership transferred successfully"}
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to transfer ownership"
        )


@router.post("/organizations/{org_id}/employees/{employee_id}/promote")
def promote_employee_to_admin(
    org_id: int,
    employee_id: int,
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Promote an employee to ADMIN role (Super Admin only).
    SUPER_ADMIN can promote employees in any organization.
    """
    # Get the organization
    organization = db.query(Organization).filter(Organization.id == org_id).first()
    if not organization:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found"
        )
    
    # Get the employee
    employee = db.query(User).filter(
        User.id == employee_id,
        User.is_deleted == False
    ).first()
    
    if not employee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Employee not found"
        )
    
    # Verify employee belongs to the specified organization
    if employee.organization_id != org_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Employee belongs to another organization"
        )
    
    # Verify current role is EMPLOYEE
    if employee.role != UserRole.EMPLOYEE:
        if employee.role == UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="User is already an admin"
            )
        elif employee.role == UserRole.SUPER_ADMIN:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot promote a SUPER_ADMIN"
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid role for promotion"
            )
    
    # Promote to ADMIN
    employee.role = UserRole.ADMIN
    
    try:
        db.commit()
        
        _log_audit(
            db=db,
            user_id=current_super_admin.id,
            organization_id=org_id,
            action="EMPLOYEE_PROMOTED_TO_ADMIN",
            metadata=f"Promoted employee {employee.email} to ADMIN role"
        )
        
        return {"message": "Employee promoted to admin successfully"}
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to promote employee"
        )


@router.post("/admins/{admin_id}/resend-invite")
def resend_admin_invitation(
    admin_id: int,
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Resend invitation to an admin (Super Admin only).
    """
    admin = db.query(User).filter(User.id == admin_id, User.role == UserRole.ADMIN).first()
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Admin not found"
    )
    
    # Create new invitation using correct token generation
    import secrets
    invitation_token = secrets.token_urlsafe(32)
    
    new_invitation = Invitation(
        email=admin.email,
        invitation_token=invitation_token,
        organization_id=admin.organization_id,
        invited_by=current_super_admin.id,
        expires_at=datetime.now(timezone.utc).replace(hour=23, minute=59, second=59),
        role=UserRole.ADMIN,
    )
    db.add(new_invitation)
    db.commit()
    
    _log_audit(
        db=db,
        user_id=current_super_admin.id,
        organization_id=admin.organization_id,
        action="ADMIN_INVITE_RESENT",
        metadata=f"Resent invitation to admin: {admin.email}"
    )
    
    return {
        "message": "Admin invitation resent successfully",
        "invitation_token": invitation_token,
        "expires_at": new_invitation.expires_at
    }


# ==================== Platform Analytics ====================

@router.get("/analytics/overview")
def get_platform_analytics(
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Get platform-wide analytics across all organizations (Super Admin only).
    Returns 5 key metrics: Organizations, Pending Organizations, Organization Requests, Admins, Employees.
    """
    total_organizations = db.query(Organization).filter(Organization.is_deleted == False).count()
    total_admins = db.query(User).filter(User.role == UserRole.ADMIN, User.is_deleted == False).count()
    total_employees = db.query(User).filter(User.role == UserRole.EMPLOYEE, User.is_deleted == False).count()
    pending_organizations = db.query(Organization).filter(
        Organization.status == OrganizationStatus.PENDING,
        Organization.is_deleted == False
    ).count()
    
    # Add pending organization requests count
    from app.models.models import OrganizationRequestStatus
    pending_org_requests = db.query(OrganizationRequest).filter(
        OrganizationRequest.status == OrganizationRequestStatus.PENDING
    ).count()
    
    return {
        "organizations": total_organizations,
        "pending_organizations": pending_organizations,
        "organization_requests": pending_org_requests,
        "admins": total_admins,
        "employees": total_employees
    }


@router.get("/analytics/top-organizations", response_model=OrganizationListResponse)
def get_top_organizations(
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    limit: int = Query(10, ge=1, le=100, description="Items per page"),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Get top organizations by productivity score (Super Admin only).
    Uses 1-based pagination with 10 items per page.
    """
    from app.analytics.services.analytics_service import get_productivity_breakdown_query
    from app.models.analytics import ProductivityClassification
    from app.analytics.utils.focus_score import calculate_focus_score
    
    # Get all active organizations
    organizations = db.query(Organization).filter(Organization.is_deleted == False).all()
    
    # Get total count
    total = len(organizations)
    
    # Calculate pagination
    offset = (page - 1) * limit
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    
    org_stats = []
    for org in organizations:
        # Get productivity breakdown for this organization
        productivity_data = get_productivity_breakdown_query(
            db, org.id, None, None, None
        )
        
        productive_time = 0
        neutral_time = 0
        non_productive_time = 0
        
        for classification, duration in productivity_data:
            if classification == ProductivityClassification.PRODUCTIVE:
                productive_time = duration or 0
            elif classification == ProductivityClassification.NEUTRAL:
                neutral_time = duration or 0
            elif classification == ProductivityClassification.NON_PRODUCTIVE:
                non_productive_time = duration or 0
        
        # Calculate focus score using existing formula
        total_active_time = productive_time + neutral_time + non_productive_time
        productivity_score = calculate_focus_score(productive_time, total_active_time)
        
        # Get employee count
        employee_count = db.query(User).filter(
            User.organization_id == org.id,
            User.role == UserRole.EMPLOYEE,
            User.is_deleted == False
        ).count()
        
        org_stats.append({
            "id": org.id,
            "organization_name": org.organization_name,
            "productivity_score": productivity_score,
            "employee_count": employee_count
        })
    
    # Sort by productivity score descending
    org_stats.sort(key=lambda x: x["productivity_score"], reverse=True)
    
    # Apply pagination to sorted results
    paginated_items = org_stats[offset:offset + limit]
    
    return OrganizationListResponse(
        items=paginated_items,
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages
    )


@router.get("/audit-logs", response_model=AuditLogListResponse)
def get_audit_logs(
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    limit: int = Query(20, ge=1, le=100, description="Items per page"),
    org_id: Optional[int] = Query(None),
    action_filter: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Get audit logs with optional filters (Super Admin only).
    Uses 1-based pagination with 20 items per page.
    """
    from app.models.models import AuditLog
    
    # Use joinedload to avoid N+1 queries
    from sqlalchemy.orm import joinedload
    
    query = db.query(AuditLog).options(
        joinedload(AuditLog.user),
        joinedload(AuditLog.organization)
    )
    
    if org_id:
        query = query.filter(AuditLog.organization_id == org_id)
    
    if action_filter:
        query = query.filter(AuditLog.action == action_filter)
    
    # Get total count
    total = query.count()
    
    # Calculate pagination
    offset = (page - 1) * limit
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    
    logs = query.order_by(AuditLog.created_at.desc()).offset(offset).limit(limit).all()
    
    # Convert to dict items with names
    items = []
    for log in logs:
        items.append({
            "id": log.id,
            "user_id": log.user_id,
            "user_name": log.user.full_name if log.user else None,
            "organization_id": log.organization_id,
            "organization_name": log.organization.organization_name if log.organization else None,
            "action": log.action,
            "audit_metadata": log.audit_metadata,
            "created_at": log.created_at
        })
    
    return AuditLogListResponse(
        items=items,
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages
    )


def _log_audit(db: Session, user_id: int, organization_id: Optional[int], action: str, metadata: str):
    """Helper function to log audit actions."""
    from app.models.models import AuditLog
    audit_log = AuditLog(
        user_id=user_id,
        organization_id=organization_id,
        action=action,
        audit_metadata=metadata
    )
    db.add(audit_log)
    db.commit()
