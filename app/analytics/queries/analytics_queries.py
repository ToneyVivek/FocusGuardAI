"""
Analytics query layer for FocusGuard.

Provides reusable query helpers for analytics calculations.
Uses SQL aggregation for performance.
"""
from datetime import datetime, date
from typing import Optional, Tuple, List, Any
from sqlalchemy import func, and_, desc, case
from sqlalchemy.orm import Session

from app.models.analytics import BrowserActivity
from app.models.models import IdleSession, ProductivityClassification, WebsiteCategory


def apply_date_filter(query, model, start_date: Optional[date], end_date: Optional[date], time_field: str):
    """
    Apply date filter to a query.
    
    Args:
        query: SQLAlchemy query object
        model: Model class
        start_date: Optional start date
        end_date: Optional end date
        time_field: Name of the time field to filter on
        
    Returns:
        Filtered query
    """
    conditions = []
    
    if start_date:
        start_datetime = datetime.combine(start_date, datetime.min.time())
        conditions.append(getattr(model, time_field) >= start_datetime)
    
    if end_date:
        end_datetime = datetime.combine(end_date, datetime.max.time())
        conditions.append(getattr(model, time_field) <= end_datetime)
    
    if conditions:
        query = query.filter(and_(*conditions))
    
    return query


def get_summary_metrics_query(
    db: Session,
    organization_id: int,
    user_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None
) -> Tuple[Any, Any]:
    """
    Get summary metrics for browser activities and idle sessions.
    
    Args:
        db: Database session
        organization_id: Organization ID
        user_id: Optional user ID for user-specific queries
        start_date: Optional start date filter
        end_date: Optional end date filter
        
    Returns:
        Tuple of (browser_totals, idle_totals)
    """
    # Browser activity totals
    browser_query = db.query(
        func.sum(BrowserActivity.duration_seconds).label("total_focus_time"),
        func.count(BrowserActivity.id).label("completed_sessions")
    ).filter(BrowserActivity.organization_id == organization_id)
    
    if user_id:
        browser_query = browser_query.filter(BrowserActivity.user_id == user_id)
    
    browser_query = apply_date_filter(browser_query, BrowserActivity, start_date, end_date, "session_start_time")
    browser_totals = browser_query.first()
    
    # Idle session totals
    idle_query = db.query(
        func.sum(IdleSession.duration_seconds).label("idle_time"),
        func.count(IdleSession.id).label("idle_sessions")
    ).filter(IdleSession.organization_id == organization_id)
    
    if user_id:
        idle_query = idle_query.filter(IdleSession.user_id == user_id)
    
    idle_query = apply_date_filter(idle_query, IdleSession, start_date, end_date, "idle_start_time")
    idle_totals = idle_query.first()
    
    return browser_totals, idle_totals


def get_productivity_breakdown_query(
    db: Session,
    organization_id: int,
    user_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None
) -> List[Tuple[str, int]]:
    """
    Get productivity breakdown by classification.
    
    Args:
        db: Database session
        organization_id: Organization ID
        user_id: Optional user ID for user-specific queries
        start_date: Optional start date filter
        end_date: Optional end date filter
        
    Returns:
        List of (classification, duration_seconds) tuples
    """
    query = db.query(
        BrowserActivity.productivity_classification,
        func.sum(BrowserActivity.duration_seconds).label("duration")
    ).filter(BrowserActivity.organization_id == organization_id)
    
    if user_id:
        query = query.filter(BrowserActivity.user_id == user_id)
    
    query = apply_date_filter(query, BrowserActivity, start_date, end_date, "session_start_time")
    query = query.group_by(BrowserActivity.productivity_classification).all()
    
    return query


def get_category_breakdown_query(
    db: Session,
    organization_id: int,
    user_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None
) -> List[Tuple[str, int, int]]:
    """
    Get category breakdown with duration and session count.
    
    Args:
        db: Database session
        organization_id: Organization ID
        user_id: Optional user ID for user-specific queries
        start_date: Optional start date filter
        end_date: Optional end date filter
        
    Returns:
        List of (category, duration_seconds, session_count) tuples
    """
    query = db.query(
        BrowserActivity.website_category,
        func.sum(BrowserActivity.duration_seconds).label("duration"),
        func.count(BrowserActivity.id).label("session_count")
    ).filter(BrowserActivity.organization_id == organization_id)
    
    if user_id:
        query = query.filter(BrowserActivity.user_id == user_id)
    
    query = apply_date_filter(query, BrowserActivity, start_date, end_date, "session_start_time")
    query = query.group_by(BrowserActivity.website_category).order_by(desc("duration")).all()
    
    return query


def get_domain_breakdown_query(
    db: Session,
    organization_id: int,
    user_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    limit: int = 10
) -> List[Tuple[str, int, int]]:
    """
    Get domain breakdown with duration and session count.
    
    Args:
        db: Database session
        organization_id: Organization ID
        user_id: Optional user ID for user-specific queries
        start_date: Optional start date filter
        end_date: Optional end date filter
        limit: Maximum number of domains to return
        
    Returns:
        List of (domain, duration_seconds, session_count) tuples
    """
    query = db.query(
        BrowserActivity.website_domain,
        func.sum(BrowserActivity.duration_seconds).label("duration"),
        func.count(BrowserActivity.id).label("session_count")
    ).filter(BrowserActivity.organization_id == organization_id)
    
    if user_id:
        query = query.filter(BrowserActivity.user_id == user_id)
    
    query = apply_date_filter(query, BrowserActivity, start_date, end_date, "session_start_time")
    query = query.group_by(BrowserActivity.website_domain).order_by(desc("duration")).limit(limit).all()
    
    return query


def get_timeline_query(
    db: Session,
    organization_id: int,
    user_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    limit: int = 100
) -> List[BrowserActivity]:
    """
    Get timeline of browser activities.
    
    Args:
        db: Database session
        organization_id: Organization ID
        user_id: Optional user ID for user-specific queries
        start_date: Optional start date filter
        end_date: Optional end date filter
        limit: Maximum number of records to return (only applied if no date range specified)
        
    Returns:
        List of BrowserActivity objects
    """
    query = db.query(BrowserActivity).filter(BrowserActivity.organization_id == organization_id)
    
    if user_id:
        query = query.filter(BrowserActivity.user_id == user_id)
    
    query = apply_date_filter(query, BrowserActivity, start_date, end_date, "session_start_time")
    
    # Only apply limit if no date range is specified
    # When a date range is provided, we need all records in that range for accurate aggregation
    if not start_date and not end_date:
        query = query.order_by(BrowserActivity.session_start_time.desc()).limit(limit)
    else:
        query = query.order_by(BrowserActivity.session_start_time.asc())
    
    return query.all()


def get_activity_events_count_query(
    db: Session,
    organization_id: int,
    user_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None
) -> int:
    """
    Get count of activity events.
    
    Args:
        db: Database session
        organization_id: Organization ID
        user_id: Optional user ID for user-specific queries
        start_date: Optional start date filter
        end_date: Optional end date filter
        
    Returns:
        Count of activity events
    """
    from app.models.analytics import ActivityEvent
    
    query = db.query(func.count(ActivityEvent.id)).filter(ActivityEvent.organization_id == organization_id)
    
    if user_id:
        query = query.filter(ActivityEvent.user_id == user_id)
    
    query = apply_date_filter(query, ActivityEvent, start_date, end_date, "timestamp")
    
    return query.scalar() or 0


def get_employee_rankings_query(
    db: Session,
    organization_id: int,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    limit: int = 10
) -> List[Tuple[int, str, int, int]]:
    """
    Get employee rankings by focus score.
    
    Args:
        db: Database session
        organization_id: Organization ID
        start_date: Optional start date filter
        end_date: Optional end date filter
        limit: Maximum number of employees to return
        
    Returns:
        List of (user_id, username, productive_time, total_active_time) tuples
    """
    from app.models.models import User
    
    # Calculate productive and total active time per user
    productive_time = func.sum(
        case(
            (BrowserActivity.productivity_classification == ProductivityClassification.PRODUCTIVE, BrowserActivity.duration_seconds),
            else_=0
        )
    )
    
    total_active_time = func.sum(BrowserActivity.duration_seconds)
    
    query = db.query(
        User.id,
        User.full_name,
        productive_time.label("productive_time"),
        total_active_time.label("total_active_time")
    ).join(BrowserActivity, User.id == BrowserActivity.user_id).filter(
        BrowserActivity.organization_id == organization_id
    )
    
    query = apply_date_filter(query, BrowserActivity, start_date, end_date, "session_start_time")
    query = query.group_by(User.id, User.full_name).order_by(desc("productive_time")).limit(limit).all()
    
    return query


def get_trends_query(
    db: Session,
    organization_id: int,
    user_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None
) -> List[Tuple[date, int, int, int]]:
    """
    Get trends data grouped by date.
    
    Args:
        db: Database session
        organization_id: Organization ID
        user_id: Optional user ID for user-specific queries
        start_date: Optional start date filter
        end_date: Optional end date filter
        
    Returns:
        List of (date, productive_time, total_active_time, idle_time) tuples
    """
    productive_time = func.sum(
        case(
            (BrowserActivity.productivity_classification == ProductivityClassification.PRODUCTIVE, BrowserActivity.duration_seconds),
            else_=0
        )
    )
    
    total_active_time = func.sum(BrowserActivity.duration_seconds)
    
    # Get browser activity by date
    browser_query = db.query(
        func.date(BrowserActivity.session_start_time).label("date"),
        productive_time.label("productive_time"),
        total_active_time.label("total_active_time")
    ).filter(BrowserActivity.organization_id == organization_id)
    
    if user_id:
        browser_query = browser_query.filter(BrowserActivity.user_id == user_id)
    
    browser_query = apply_date_filter(browser_query, BrowserActivity, start_date, end_date, "session_start_time")
    browser_query = browser_query.group_by(func.date(BrowserActivity.session_start_time)).all()
    
    # Get idle time by date
    idle_query = db.query(
        func.date(IdleSession.idle_start_time).label("date"),
        func.sum(IdleSession.duration_seconds).label("idle_time")
    ).filter(IdleSession.organization_id == organization_id)
    
    if user_id:
        idle_query = idle_query.filter(IdleSession.user_id == user_id)
    
    idle_query = apply_date_filter(idle_query, IdleSession, start_date, end_date, "idle_start_time")
    idle_query = idle_query.group_by(func.date(IdleSession.idle_start_time)).all()
    
    # Merge results into a dictionary by date
    trends_data = {}
    
    for row in browser_query:
        trends_data[row.date] = {
            'productive_time': row.productive_time or 0,
            'total_active_time': row.total_active_time or 0,
            'idle_time': 0
        }
    
    for row in idle_query:
        if row.date not in trends_data:
            trends_data[row.date] = {
                'productive_time': 0,
                'total_active_time': 0,
                'idle_time': 0
            }
        trends_data[row.date]['idle_time'] = row.idle_time or 0
    
    # Convert to sorted list of tuples
    result = [
        (date_obj, data['productive_time'], data['total_active_time'], data['idle_time'])
        for date_obj, data in sorted(trends_data.items())
    ]
    
    return result


def get_hourly_analytics_query(
    db: Session,
    organization_id: int,
    user_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None
) -> List[Tuple[int, int, int, int]]:
    """
    Get analytics data grouped by hour of the day.
    
    Args:
        db: Database session
        organization_id: Organization ID
        user_id: Optional user ID for user-specific queries
        start_date: Optional start date filter
        end_date: Optional end date filter
        
    Returns:
        List of (hour, active_time_seconds, productive_time_seconds, idle_time_seconds) tuples
        Hour is 0-23 representing the hour of the day
    """
    # Get browser activity by hour
    productive_time = func.sum(
        case(
            (BrowserActivity.productivity_classification == ProductivityClassification.PRODUCTIVE, BrowserActivity.duration_seconds),
            else_=0
        )
    )
    
    active_time = func.sum(BrowserActivity.duration_seconds)
    
    browser_query = db.query(
        func.extract('hour', BrowserActivity.session_start_time).label("hour"),
        active_time.label("active_time"),
        productive_time.label("productive_time")
    ).filter(BrowserActivity.organization_id == organization_id)
    
    if user_id:
        browser_query = browser_query.filter(BrowserActivity.user_id == user_id)
    
    browser_query = apply_date_filter(browser_query, BrowserActivity, start_date, end_date, "session_start_time")
    browser_query = browser_query.group_by(func.extract('hour', BrowserActivity.session_start_time)).all()
    
    # Get idle time by hour
    idle_query = db.query(
        func.extract('hour', IdleSession.idle_start_time).label("hour"),
        func.sum(IdleSession.duration_seconds).label("idle_time")
    ).filter(IdleSession.organization_id == organization_id)
    
    if user_id:
        idle_query = idle_query.filter(IdleSession.user_id == user_id)
    
    idle_query = apply_date_filter(idle_query, IdleSession, start_date, end_date, "idle_start_time")
    idle_query = idle_query.group_by(func.extract('hour', IdleSession.idle_start_time)).all()
    
    # Merge results into a dictionary by hour
    hourly_data = {}
    
    for row in browser_query:
        hour = int(row.hour) if row.hour is not None else 0
        hourly_data[hour] = {
            'active_time': row.active_time or 0,
            'productive_time': row.productive_time or 0,
            'idle_time': 0
        }
    
    for row in idle_query:
        hour = int(row.hour) if row.hour is not None else 0
        if hour not in hourly_data:
            hourly_data[hour] = {
                'active_time': 0,
                'productive_time': 0,
                'idle_time': 0
            }
        hourly_data[hour]['idle_time'] = row.idle_time or 0
    
    # Convert to sorted list of tuples
    result = [
        (hour, data['active_time'], data['productive_time'], data['idle_time'])
        for hour, data in sorted(hourly_data.items())
    ]
    
    return result
