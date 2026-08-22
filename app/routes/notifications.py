"""
Notification API routes.

Multi-tenant security: All endpoints derive user_id and organization_id
from authentication, not from request parameters.
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.dependencies.deps import get_db, get_current_user
from app.models.models import User
from app.schemas.schemas import (
    NotificationResponse,
    NotificationListResponse,
    NotificationMarkRead,
    NotificationMarkAllRead,
)
from app.services.notification import NotificationService

router = APIRouter()


@router.get("/notifications", response_model=NotificationListResponse)
def get_notifications(
    limit: int = Query(50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Get notifications for the current user.
    
    Security: Only returns notifications belonging to the authenticated user.
    Multi-tenant: Filters by organization if user belongs to one.
    """
    notifications = NotificationService.get_user_notifications(
        db=db,
        user_id=current_user.id,
        organization_id=current_user.organization_id,
        limit=limit,
    )
    
    unread_count = NotificationService.get_unread_count(
        db=db,
        user_id=current_user.id,
        organization_id=current_user.organization_id,
    )
    
    return NotificationListResponse(
        items=notifications,
        total=len(notifications),
        unread_count=unread_count,
    )


@router.get("/notifications/unread-count")
def get_unread_notification_count(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Get count of unread notifications for the current user.
    
    Security: Only counts notifications belonging to the authenticated user.
    """
    count = NotificationService.get_unread_count(
        db=db,
        user_id=current_user.id,
        organization_id=current_user.organization_id,
    )
    
    return {"unread_count": count}


@router.patch("/notifications/{notification_id}/read", response_model=NotificationResponse)
def mark_notification_as_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Mark a specific notification as read.
    
    Security: Only allows marking notifications that belong to the authenticated user.
    """
    notification = NotificationService.mark_as_read(
        db=db,
        notification_id=notification_id,
        user_id=current_user.id,
    )
    
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    return notification


@router.patch("/notifications/read-all")
def mark_all_notifications_as_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Mark all notifications as read for the current user.
    
    Security: Only marks notifications belonging to the authenticated user.
    """
    count = NotificationService.mark_all_as_read(
        db=db,
        user_id=current_user.id,
        organization_id=current_user.organization_id,
    )
    
    return {"marked_read": count}


@router.delete("/notifications/{notification_id}")
def delete_notification(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Delete a specific notification.
    
    Security: Only allows deleting notifications that belong to the authenticated user.
    """
    deleted = NotificationService.delete_notification(
        db=db,
        notification_id=notification_id,
        user_id=current_user.id,
    )
    
    if not deleted:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    return {"message": "Notification deleted"}
