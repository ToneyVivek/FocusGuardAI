"""
Super Admin Routes
Endpoints for platform-wide administration accessible only by SUPER_ADMIN role
"""
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.dependencies.deps import get_db, get_current_super_admin
from app.models.models import User, Organization, OrganizationStatus, UserRole, Invitation
from app.schemas.schemas import OrganizationCreate, OrganizationResponse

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


@router.get("/organizations", response_model=list[OrganizationResponse])
def list_organizations(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    status_filter: Optional[OrganizationStatus] = Query(None),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    List all organizations with optional status filter (Super Admin only).
    Includes admin and employee counts for each organization.
    """
    query = db.query(Organization)
    
    if status_filter:
        query = query.filter(Organization.status == status_filter)
    
    organizations = query.order_by(Organization.created_at.desc()).offset(skip).limit(limit).all()
    
    # Add admin and employee counts to each organization
    result = []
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
        result.append(org_dict)
    
    return result


@router.get("/organizations/{org_id}", response_model=OrganizationResponse)
def get_organization(
    org_id: int,
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Get organization details by ID (Super Admin only).
    """
    organization = db.query(Organization).filter(Organization.id == org_id).first()
    if not organization:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found"
        )
    return organization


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


@router.get("/organizations/{org_id}/admins")
def list_organization_admins(
    org_id: int,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    List all admins in a specific organization (Super Admin only).
    Returns only ADMIN users belonging to the organization.
    Excludes deleted users and never returns hashed_password.
    """
    from app.schemas.schemas import UserResponse
    
    organization = db.query(Organization).filter(Organization.id == org_id).first()
    if not organization:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found"
        )
    
    admins = db.query(User).filter(
        User.organization_id == org_id,
        User.role == UserRole.ADMIN,
        User.is_deleted == False
    ).offset(skip).limit(limit).all()
    
    # Use UserResponse schema to exclude hashed_password
    return {
        "organization_id": org_id,
        "total": len(admins),
        "admins": [UserResponse.model_validate(admin) for admin in admins]
    }


@router.get("/organizations/{org_id}/employees")
def list_organization_employees(
    org_id: int,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    List all employees in an organization (Super Admin only).
    """
    organization = db.query(Organization).filter(Organization.id == org_id).first()
    if not organization:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found"
        )
    
    employees = db.query(User).filter(
        User.organization_id == org_id,
        User.is_deleted == False
    ).offset(skip).limit(limit).all()
    
    return {
        "organization_id": org_id,
        "total": len(employees),
        "employees": employees
    }


# ==================== Admin Management ====================

@router.get("/admins")
def list_all_admins(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    org_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    List all organization admins across all organizations (Super Admin only).
    Returns admin data without password hashes.
    """
    from app.schemas.schemas import UserResponse
    
    query = db.query(User).filter(User.role == UserRole.ADMIN, User.is_deleted == False)
    
    if org_id:
        query = query.filter(User.organization_id == org_id)
    
    admins = query.offset(skip).limit(limit).all()
    
    # Use UserResponse schema to exclude hashed_password
    return {
        "total": len(admins),
        "admins": [UserResponse.model_validate(admin) for admin in admins]
    }


@router.put("/admins/{admin_id}/status")
def update_admin_status(
    admin_id: int,
    is_active: bool,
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
    
    admin.is_active = is_active
    db.commit()
    
    action = "ADMIN_ACTIVATED" if is_active else "ADMIN_DEACTIVATED"
    _log_audit(
        db=db,
        user_id=current_super_admin.id,
        organization_id=admin.organization_id,
        action=action,
        metadata=f"Admin {admin.email} status changed to {is_active}"
    )
    
    return {"message": f"Admin {'activated' if is_active else 'deactivated'} successfully"}


@router.post("/admins/{admin_id}/reset-password")
def reset_admin_password(
    admin_id: int,
    new_password: str = Query(..., min_length=8),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Reset an admin's password (Super Admin only).
    Only resets ADMIN role users, not SUPER_ADMIN or EMPLOYEE.
    """
    from app.core.security import get_password_hash
    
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
    Returns 4 key metrics: Organizations, Pending Requests, Admins, Employees.
    """
    total_organizations = db.query(Organization).filter(Organization.is_deleted == False).count()
    total_admins = db.query(User).filter(User.role == UserRole.ADMIN, User.is_deleted == False).count()
    total_employees = db.query(User).filter(User.role == UserRole.EMPLOYEE, User.is_deleted == False).count()
    pending_organizations = db.query(Organization).filter(
        Organization.status == OrganizationStatus.PENDING,
        Organization.is_deleted == False
    ).count()
    
    return {
        "organizations": total_organizations,
        "pending_requests": pending_organizations,
        "admins": total_admins,
        "employees": total_employees
    }


@router.get("/analytics/top-organizations")
def get_top_organizations(
    limit: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Get top organizations by employee count or activity (Super Admin only).
    """
    organizations = db.query(Organization).filter(Organization.is_deleted == False).order_by(
        Organization.created_at.desc()
    ).limit(limit).all()
    
    org_stats = []
    for org in organizations:
        employee_count = db.query(User).filter(
            User.organization_id == org.id,
            User.is_deleted == False
        ).count()
        
        org_stats.append({
            "id": org.id,
            "name": org.organization_name,
            "industry": org.industry,
            "status": org.status,
            "employee_count": employee_count,
            "created_at": org.created_at
        })
    
    return {"organizations": org_stats}


@router.get("/audit-logs")
def get_audit_logs(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    org_id: Optional[int] = Query(None),
    action_filter: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_super_admin: User = Depends(get_current_super_admin),
):
    """
    Get audit logs with optional filters (Super Admin only).
    """
    from app.models.models import AuditLog
    
    query = db.query(AuditLog)
    
    if org_id:
        query = query.filter(AuditLog.organization_id == org_id)
    
    if action_filter:
        query = query.filter(AuditLog.action == action_filter)
    
    logs = query.order_by(AuditLog.created_at.desc()).offset(skip).limit(limit).all()
    
    return {
        "total": len(logs),
        "logs": logs
    }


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
