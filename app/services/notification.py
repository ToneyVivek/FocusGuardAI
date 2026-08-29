"""
Notification service for creating and managing user notifications.

Multi-tenant security: All notifications are scoped to user and organization.
"""
from datetime import datetime, timezone
from typing import Optional
from sqlalchemy.orm import Session

from app.models.models import Notification, NotificationType, User, Organization


class NotificationService:
    """Service for creating and managing notifications."""

    @staticmethod
    def create_notification(
        db: Session,
        user_id: int,
        notification_type: NotificationType,
        title: str,
        message: str,
        organization_id: Optional[int] = None,
        reference_id: Optional[int] = None,
        reference_type: Optional[str] = None,
    ) -> Notification:
        """
        Create a new notification for a user.
        
        Security: Caller must ensure user_id belongs to the current user's organization
        if organization_id is provided.
        """
        notification = Notification(
            user_id=user_id,
            organization_id=organization_id,
            type=notification_type,
            title=title,
            message=message,
            reference_id=reference_id,
            reference_type=reference_type,
            is_read=False,
        )
        db.add(notification)
        db.commit()
        db.refresh(notification)
        return notification

    @staticmethod
    def get_user_notifications(
        db: Session,
        user_id: int,
        organization_id: Optional[int] = None,
        limit: int = 50,
    ) -> list[Notification]:
        """
        Get notifications for a specific user.
        
        Security: Only returns notifications for the specified user_id.
        If organization_id is provided, filters by organization as well.
        """
        query = db.query(Notification).filter(Notification.user_id == user_id)
        
        if organization_id is not None:
            query = query.filter(Notification.organization_id == organization_id)
        
        return query.order_by(Notification.created_at.desc()).limit(limit).all()

    @staticmethod
    def get_unread_count(
        db: Session,
        user_id: int,
        organization_id: Optional[int] = None,
    ) -> int:
        """
        Get count of unread notifications for a user.
        
        Security: Only counts notifications for the specified user_id.
        """
        query = db.query(Notification).filter(
            Notification.user_id == user_id,
            Notification.is_read == False,
        )
        
        if organization_id is not None:
            query = query.filter(Notification.organization_id == organization_id)
        
        return query.count()

    @staticmethod
    def mark_as_read(
        db: Session,
        notification_id: int,
        user_id: int,
    ) -> Optional[Notification]:
        """
        Mark a notification as read.
        
        Security: Only allows marking notifications that belong to the specified user_id.
        """
        notification = db.query(Notification).filter(
            Notification.id == notification_id,
            Notification.user_id == user_id,
        ).first()
        
        if not notification:
            return None
        
        notification.is_read = True
        notification.read_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(notification)
        return notification

    @staticmethod
    def mark_all_as_read(
        db: Session,
        user_id: int,
        organization_id: Optional[int] = None,
    ) -> int:
        """
        Mark all notifications as read for a user.
        
        Security: Only marks notifications that belong to the specified user_id.
        """
        query = db.query(Notification).filter(
            Notification.user_id == user_id,
            Notification.is_read == False,
        )
        
        if organization_id is not None:
            query = query.filter(Notification.organization_id == organization_id)
        
        count = query.count()
        query.update(
            {"is_read": True, "read_at": datetime.now(timezone.utc)},
            synchronize_session=False,
        )
        db.commit()
        return count

    @staticmethod
    def delete_notification(
        db: Session,
        notification_id: int,
        user_id: int,
    ) -> bool:
        """
        Delete a notification.
        
        Security: Only allows deleting notifications that belong to the specified user_id.
        """
        notification = db.query(Notification).filter(
            Notification.id == notification_id,
            Notification.user_id == user_id,
        ).first()
        
        if not notification:
            return False
        
        db.delete(notification)
        db.commit()
        return True


# Notification creation helpers for common events

class NotificationHelpers:
    """Helper methods for creating specific notification types."""

    @staticmethod
    def password_reset_request(
        db: Session,
        admin_user_id: int,
        requesting_user_name: str,
        requesting_user_id: int,
        organization_id: int,
        reset_request_id: int,
    ) -> Notification:
        """Create notification for admin about password reset request."""
        return NotificationService.create_notification(
            db=db,
            user_id=admin_user_id,
            notification_type=NotificationType.PASSWORD_RESET_REQUEST,
            title="Password Reset Request",
            message=f"{requesting_user_name} requested a password reset.",
            organization_id=organization_id,
            reference_id=reset_request_id,
            reference_type="password_reset_request",
        )

    @staticmethod
    def password_reset_approved(
        db: Session,
        user_id: int,
        organization_id: int,
    ) -> Notification:
        """Create notification for user about approved password reset."""
        return NotificationService.create_notification(
            db=db,
            user_id=user_id,
            notification_type=NotificationType.PASSWORD_RESET_APPROVED,
            title="Password Reset Approved",
            message="Your password reset request was approved. You can now change your password.",
            organization_id=organization_id,
            reference_type="password_reset",
        )

    @staticmethod
    def password_reset_rejected(
        db: Session,
        user_id: int,
        organization_id: int,
        rejection_reason: Optional[str] = None,
    ) -> Notification:
        """Create notification for user about rejected password reset."""
        message = "Your password reset request was rejected."
        if rejection_reason:
            message += f" Reason: {rejection_reason}"
        
        return NotificationService.create_notification(
            db=db,
            user_id=user_id,
            notification_type=NotificationType.PASSWORD_RESET_REJECTED,
            title="Password Reset Rejected",
            message=message,
            organization_id=organization_id,
            reference_type="password_reset",
        )

    @staticmethod
    def organization_invitation(
        db: Session,
        user_id: int,
        organization_id: int,
        organization_name: str,
        invitation_id: int,
    ) -> Notification:
        """Create notification for user about new organization invitation."""
        return NotificationService.create_notification(
            db=db,
            user_id=user_id,
            notification_type=NotificationType.ORGANIZATION_INVITATION,
            title="New Organization Invitation",
            message=f"You have been invited to join {organization_name}.",
            organization_id=organization_id,
            reference_id=invitation_id,
            reference_type="invitation",
        )

    @staticmethod
    def invitation_accepted(
        db: Session,
        admin_user_id: int,
        organization_id: int,
        user_name: str,
    ) -> Notification:
        """Create notification for admin about accepted invitation."""
        return NotificationService.create_notification(
            db=db,
            user_id=admin_user_id,
            notification_type=NotificationType.INVITATION_ACCEPTED,
            title="Invitation Accepted",
            message=f"{user_name} accepted your invitation to join the organization.",
            organization_id=organization_id,
            reference_type="invitation",
        )

    @staticmethod
    def productivity_insight(
        db: Session,
        user_id: int,
        organization_id: int,
        insight_message: str,
    ) -> Notification:
        """Create notification for user about productivity insight."""
        return NotificationService.create_notification(
            db=db,
            user_id=user_id,
            notification_type=NotificationType.PRODUCTIVITY_INSIGHT,
            title="Productivity Insight",
            message=insight_message,
            organization_id=organization_id,
            reference_type="analytics",
        )

    @staticmethod
    def organization_request(
        db: Session,
        super_admin_user_id: int,
        requester_name: str,
        organization_name: str,
        request_id: int,
    ) -> Notification:
        """Create notification for Super Admin about new organization request."""
        return NotificationService.create_notification(
            db=db,
            user_id=super_admin_user_id,
            notification_type=NotificationType.ORGANIZATION_REQUEST,
            title="New Organization Request",
            message=f"A new organization request has been submitted by {requester_name} for {organization_name}.",
            organization_id=None,  # Super Admin notifications are not org-scoped
            reference_id=request_id,
            reference_type="organization_request",
        )
