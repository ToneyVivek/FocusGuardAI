import logging
import math
from datetime import datetime, date
from typing import Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy import func, distinct, desc, case, literal_column, and_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.analytics import BrowserActivity
from app.models.models import User, WebsiteCategory, ProductivityClassification, IdleSession
from app.schemas.analytics_schemas import (
    BrowserActivityCreate, 
    BrowserActivityResponse,
    UnifiedTimelineItem
)
from app.services.audit import create_audit_log
from app.services.classification_service import classification_service
from app.services.domain_normalization import domain_normalization_service
from app.services.duplicate_detection import duplicate_detection_service

logger = logging.getLogger(__name__)


def parse_and_validate_date_filter(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Tuple[Optional[date], Optional[date]]:
    """
    Parse and validate date filter parameters.
    
    Args:
        start_date: ISO-8601 date string (e.g., "2026-07-01")
        end_date: ISO-8601 date string (e.g., "2026-07-15")
        
    Returns:
        Tuple of (start_date, end_date) as date objects or None
        
    Raises:
        HTTPException: If dates are invalid or end_date < start_date
    """
    parsed_start = None
    parsed_end = None
    
    if start_date:
        try:
            parsed_start = date.fromisoformat(start_date)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid start_date format: {start_date}. Expected ISO-8601 format (YYYY-MM-DD)."
            )
    
    if end_date:
        try:
            parsed_end = date.fromisoformat(end_date)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid end_date format: {end_date}. Expected ISO-8601 format (YYYY-MM-DD)."
            )
    
    # Validate date range
    if parsed_start and parsed_end and parsed_end < parsed_start:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="end_date must be greater than or equal to start_date"
        )
    
    return parsed_start, parsed_end


def apply_browser_activity_date_filter(query, start_date: Optional[date], end_date: Optional[date]):
    """
    Apply date filter to BrowserActivity query using session_start_time.
    
    Args:
        query: SQLAlchemy query object
        start_date: Optional start date
        end_date: Optional end date
        
    Returns:
        Filtered query
    """
    conditions = []
    
    if start_date:
        # Filter for session_start_time >= start_date 00:00:00
        start_datetime = datetime.combine(start_date, datetime.min.time())
        conditions.append(BrowserActivity.session_start_time >= start_datetime)
    
    if end_date:
        # Filter for session_start_time <= end_date 23:59:59
        end_datetime = datetime.combine(end_date, datetime.max.time())
        conditions.append(BrowserActivity.session_start_time <= end_datetime)
    
    if conditions:
        query = query.filter(and_(*conditions))
    
    return query


def apply_idle_session_date_filter(query, start_date: Optional[date], end_date: Optional[date]):
    """
    Apply date filter to IdleSession query using idle_start_time.
    
    Args:
        query: SQLAlchemy query object
        start_date: Optional start date
        end_date: Optional end date
        
    Returns:
        Filtered query
    """
    conditions = []
    
    if start_date:
        # Filter for idle_start_time >= start_date 00:00:00
        start_datetime = datetime.combine(start_date, datetime.min.time())
        conditions.append(IdleSession.idle_start_time >= start_datetime)
    
    if end_date:
        # Filter for idle_start_time <= end_date 23:59:59
        end_datetime = datetime.combine(end_date, datetime.max.time())
        conditions.append(IdleSession.idle_start_time <= end_datetime)
    
    if conditions:
        query = query.filter(and_(*conditions))
    
    return query


def record_browser_activity(
    db: Session,
    activity_in: BrowserActivityCreate,
    user: User,
) -> BrowserActivityResponse:
    """
    Records a completed browser session for analytics.
    
    This function is called when a user switches browser tabs.
    The previous tab's session is recorded as a completed session.
    
    Business logic moved to backend:
    - Classification: Backend determines category and productivity
    - Duration: Backend calculates duration from timestamps
    - Organization: Extracted from JWT, not from client
    
    Transaction flow:
    1. Validate user belongs to an organization
    2. Classify website (backend determines category/productivity)
    3. Calculate duration (backend computes from timestamps)
    4. Create browser activity record
    5. Commit transaction
    6. Return recorded activity
    
    Args:
        db: Database session
        activity_in: Browser activity data from extension (raw data only)
        user: Authenticated user (from JWT token)
        
    Returns:
        Recorded browser activity
        
    Raises:
        HTTPException: If user has no organization
    """
    # Ensure user belongs to an organization
    if user.organization_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User must belong to an organization to record activity.",
        )
    
    # Classify website (backend business logic)
    # Domain is already normalized by schema validation
    website_category, productivity_classification = classification_service.classify_website(
        activity_in.website_domain
    )
    
    # Calculate duration (backend business logic)
    duration_seconds = (
        activity_in.session_end_time - activity_in.session_start_time
    ).total_seconds()
    
    # Validate duration is positive
    if duration_seconds <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid session duration: session_end_time must be after session_start_time",
        )
    
    # Convert to integer for database column (count any positive session as at least 1 second)
    duration_seconds_int = max(1, math.ceil(duration_seconds))
    
    # Create browser activity record
    db_activity = BrowserActivity(
        organization_id=user.organization_id,  # From JWT, not client
        user_id=user.id,  # From JWT, not client
        username=user.full_name,  # Denormalized for reporting
        browser_name=activity_in.browser_name,
        website_url=activity_in.website_url,
        website_domain=activity_in.website_domain,
        page_title=activity_in.page_title,
        website_category=website_category,  # Backend-determined
        productivity_classification=productivity_classification,  # Backend-determined
        session_start_time=activity_in.session_start_time,
        session_end_time=activity_in.session_end_time,
        duration_seconds=duration_seconds_int,  # Backend-calculated (integer)
    )
    
    try:
        db.add(db_activity)
        db.commit()
        db.refresh(db_activity)
    except IntegrityError as db_error:
        # Rollback the failed transaction to reset session state
        db.rollback()
        
        # Check if this is a unique constraint violation (duplicate activity)
        if duplicate_detection_service.is_duplicate_error(db_error):
            # Idempotent: Return existing record instead of failing
            logger.info(
                "Duplicate activity detected, checking for existing record: user_id=%s, domain=%s",
                user.id,
                activity_in.website_domain,
            )
            existing_activity = duplicate_detection_service.check_duplicate(
                db=db,
                user_id=user.id,
                website_domain=activity_in.website_domain,
                session_start_time=activity_in.session_start_time,
                session_end_time=activity_in.session_end_time,
            )
            if existing_activity:
                return BrowserActivityResponse.model_validate(existing_activity)
        
        # Re-raise if not a duplicate error
        raise db_error
    
    # Audit logging (non-blocking)
    try:
        create_audit_log(
            db=db,
            action="browser_activity_recorded",
            user_id=user.id,
            organization_id=user.organization_id,
            metadata={
                "domain": activity_in.website_domain,
                "category": str(website_category),
                "productivity": str(productivity_classification),
                "duration": duration_seconds,
            },
        )
        db.commit()  # Commit audit log separately
    except Exception as audit_error:
        # Audit logging failure should never crash the main request
        logger.error(f"Audit logging failed for browser activity: {audit_error}", exc_info=True)
        # Continue normally - activity was already recorded successfully
    
    logger.info(
        "Browser activity recorded: user_id=%s, org_id=%s, domain=%s, category=%s, productivity=%s, duration=%s",
        user.id,
        user.organization_id,
        activity_in.website_domain,
        website_category,
        productivity_classification,
        duration_seconds,
    )
    
    return BrowserActivityResponse.model_validate(db_activity)


def get_user_activities(
    db: Session,
    user: User,
    limit: int = 100,
    offset: int = 0,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> list[BrowserActivityResponse]:
    """
    Retrieves browser activities for the authenticated user.
    
    Organization-aware: Only returns activities from user's organization.
    
    Args:
        db: Database session
        user: Authenticated user
        limit: Maximum number of records to return
        offset: Number of records to skip
        start_date: Optional start date filter
        end_date: Optional end date filter
        
    Returns:
        List of browser activities
    """
    if user.organization_id is None:
        return []
    
    query = (
        db.query(BrowserActivity)
        .filter(
            BrowserActivity.organization_id == user.organization_id,
            BrowserActivity.user_id == user.id,
        )
    )
    
    # Apply date filter
    query = apply_browser_activity_date_filter(query, start_date, end_date)
    
    activities = (
        query
        .order_by(BrowserActivity.session_start_time.desc())
        .limit(limit)
        .offset(offset)
        .all()
    )
    
    return [BrowserActivityResponse.model_validate(activity) for activity in activities]


def get_organization_activities(
    db: Session,
    user: User,
    limit: int = 100,
    offset: int = 0,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> list[BrowserActivityResponse]:
    """
    Retrieves browser activities for the user's organization.
    
    Only accessible by admins. Returns all activities across the organization.
    
    Args:
        db: Database session
        user: Authenticated user (must be admin)
        limit: Maximum number of records to return
        offset: Number of records to skip
        start_date: Optional start date filter
        end_date: Optional end date filter
        
    Returns:
        List of browser activities for the organization
    """
    if user.organization_id is None:
        return []
    
    query = (
        db.query(BrowserActivity)
        .filter(BrowserActivity.organization_id == user.organization_id)
    )
    
    # Apply date filter
    query = apply_browser_activity_date_filter(query, start_date, end_date)
    
    activities = (
        query
        .order_by(BrowserActivity.session_start_time.desc())
        .limit(limit)
        .offset(offset)
        .all()
    )
    
    return [BrowserActivityResponse.model_validate(activity) for activity in activities]


def format_seconds_to_hhmmss(seconds: int) -> str:
    """Helper to format duration in seconds as HH:MM:SS string."""
    if seconds is None or seconds < 0:
        return "00:00:00"
    hours = seconds // 3600
    minutes = (seconds % 3600) // 60
    secs = seconds % 60
    return f"{hours:02d}:{minutes:02d}:{secs:02d}"


def get_friendly_website_name(domain: str) -> str:
    """Helper to map normalized domain to a friendly display name."""
    mapping = {
        "github.com": "GitHub",
        "chat.openai.com": "ChatGPT",
        "openai.com": "OpenAI",
        "claude.ai": "Claude",
        "google.com": "Google",
        "youtube.com": "YouTube",
        "facebook.com": "Facebook",
        "linkedin.com": "LinkedIn",
        "slack.com": "Slack",
        "twitter.com": "Twitter",
        "x.com": "X",
    }
    normalized = domain.lower().strip()
    if normalized in mapping:
        return mapping[normalized]
    
    parts = normalized.split('.')
    if len(parts) >= 2:
        if parts[0] in ("www", "mail", "api", "m"):
            name = parts[1]
        else:
            name = parts[-2]
    else:
        name = normalized
    
    return name.capitalize()


def compute_percentage(duration_seconds: int, total_time_seconds: int) -> float:
    """Return duration share of total time, rounded to two decimal places."""
    if not total_time_seconds:
        return 0.0
    return round((duration_seconds / total_time_seconds) * 100, 2)


def get_user_analytics_summary(
    db: Session,
    user: User,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> dict:
    """
    Computes an aggregated productivity and activity summary for the user.
    Calculations are performed on-demand directly via database aggregation.
    Includes both browser activity and idle session data.
    
    Args:
        db: Database session
        user: Authenticated user
        start_date: Optional start date filter
        end_date: Optional end date filter
        
    Returns:
        Analytics summary dictionary
    """
    if user.organization_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User must belong to an organization to view analytics summary."
        )

    # 1. Total statistics (browser activity)
    totals_query = (
        db.query(
            func.sum(BrowserActivity.duration_seconds).label("total_time"),
            func.count(BrowserActivity.id).label("total_tab_switches"),
            func.count(distinct(BrowserActivity.website_domain)).label("total_websites"),
            func.max(BrowserActivity.session_end_time).label("last_activity_at"),
        )
        .filter(
            BrowserActivity.user_id == user.id,
            BrowserActivity.organization_id == user.organization_id
        )
    )
    
    # Apply date filter
    totals_query = apply_browser_activity_date_filter(totals_query, start_date, end_date)
    
    totals = totals_query.first()

    total_browser_time_seconds = getattr(totals, "total_time", 0) or 0
    total_tab_switches = getattr(totals, "total_tab_switches", 0) or 0
    total_websites_visited = getattr(totals, "total_websites", 0) or 0
    last_activity_at = getattr(totals, "last_activity_at", None)

    # 2. Idle session statistics
    idle_totals_query = (
        db.query(
            func.sum(IdleSession.duration_seconds).label("total_idle_time"),
            func.count(IdleSession.id).label("idle_sessions_count"),
        )
        .filter(
            IdleSession.user_id == user.id,
            IdleSession.organization_id == user.organization_id
        )
    )
    
    # Apply date filter
    idle_totals_query = apply_idle_session_date_filter(idle_totals_query, start_date, end_date)
    
    idle_totals = idle_totals_query.first()

    total_idle_time_seconds = getattr(idle_totals, "total_idle_time", 0) or 0
    idle_sessions_count = getattr(idle_totals, "idle_sessions_count", 0) or 0

    # 3. Calculate combined totals
    total_logged_time_seconds = total_browser_time_seconds + total_idle_time_seconds

    # 4. Time spent per productivity classification
    prod_query = (
        db.query(
            BrowserActivity.productivity_classification,
            func.sum(BrowserActivity.duration_seconds).label("duration")
        )
        .filter(
            BrowserActivity.user_id == user.id,
            BrowserActivity.organization_id == user.organization_id
        )
    )
    
    # Apply date filter
    prod_query = apply_browser_activity_date_filter(prod_query, start_date, end_date)
    
    prod_query = prod_query.group_by(BrowserActivity.productivity_classification).all()

    productive_seconds = 0
    non_productive_seconds = 0
    neutral_seconds = 0

    for classification, duration in prod_query:
        if classification == ProductivityClassification.PRODUCTIVE:
            productive_seconds = duration or 0
        elif classification == ProductivityClassification.NON_PRODUCTIVE:
            non_productive_seconds = duration or 0
        elif classification == ProductivityClassification.NEUTRAL:
            neutral_seconds = duration or 0

    # 5. Category Summary
    cat_query = (
        db.query(
            BrowserActivity.website_category,
            func.sum(BrowserActivity.duration_seconds).label("duration")
        )
        .filter(
            BrowserActivity.user_id == user.id,
            BrowserActivity.organization_id == user.organization_id
        )
    )
    
    # Apply date filter
    cat_query = apply_browser_activity_date_filter(cat_query, start_date, end_date)
    
    cat_query = cat_query.group_by(BrowserActivity.website_category).all()

    category_summary = []
    for category, duration in cat_query:
        if duration and duration > 0:
            display_name = _get_category_display_name(category)
            category_summary.append({
                "category": display_name,
                "time_spent": format_seconds_to_hhmmss(duration),
                "duration_seconds": duration,
                "percentage": compute_percentage(duration, total_browser_time_seconds),
            })
    category_summary.sort(key=lambda item: item["duration_seconds"], reverse=True)

    # 6. Website Summary
    web_query = (
        db.query(
            BrowserActivity.website_domain,
            func.min(BrowserActivity.website_url).label("url"),
            func.sum(BrowserActivity.duration_seconds).label("duration"),
            func.count(BrowserActivity.id).label("visits")
        )
        .filter(
            BrowserActivity.user_id == user.id,
            BrowserActivity.organization_id == user.organization_id
        )
    )
    
    # Apply date filter
    web_query = apply_browser_activity_date_filter(web_query, start_date, end_date)
    
    web_query = web_query.group_by(BrowserActivity.website_domain).order_by(desc("duration")).all()

    website_summary = []
    for domain, url, duration, visits in web_query:
        if not duration or duration <= 0:
            continue
        website_summary.append({
            "name": get_friendly_website_name(domain),
            "domain": domain,
            "url": url,
            "time_spent": format_seconds_to_hhmmss(duration),
            "duration_seconds": duration,
            "visits": visits or 0,
            "percentage": compute_percentage(duration, total_browser_time_seconds),
        })

    return {
        "user": {
            "id": user.id,
            "username": user.full_name,
            "email": user.email
        },
        "productive_time": format_seconds_to_hhmmss(productive_seconds),
        "non_productive_time": format_seconds_to_hhmmss(non_productive_seconds),
        "neutral_time": format_seconds_to_hhmmss(neutral_seconds),
        "total_websites_visited": total_websites_visited,
        "total_tab_switches": total_tab_switches,
        "total_time": format_seconds_to_hhmmss(total_browser_time_seconds),
        "idle_time": format_seconds_to_hhmmss(total_idle_time_seconds),
        "total_browser_time": format_seconds_to_hhmmss(total_browser_time_seconds),
        "total_logged_time": format_seconds_to_hhmmss(total_logged_time_seconds),
        "idle_sessions": idle_sessions_count,
        "last_activity_at": last_activity_at,
        "category_summary": category_summary,
        "website_summary": website_summary
    }


def get_user_unified_timeline(
    db: Session,
    user: User,
    limit: int = 100,
    offset: int = 0,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> list[UnifiedTimelineItem]:
    """
    Retrieves a unified chronological timeline of browser activities and idle sessions for the user.
    
    Combines both BrowserActivity and IdleSession records, sorted by start time descending.
    Each item includes a 'type' field to distinguish between 'activity' and 'idle'.
    
    Args:
        db: Database session
        user: Authenticated user
        limit: Maximum number of records to return
        offset: Number of records to skip
        start_date: Optional start date filter
        end_date: Optional end date filter
        
    Returns:
        List of unified timeline items
    """
    if user.organization_id is None:
        return []
    
    # Query browser activities
    browser_query = (
        db.query(BrowserActivity)
        .filter(
            BrowserActivity.organization_id == user.organization_id,
            BrowserActivity.user_id == user.id,
        )
    )
    
    # Apply date filter
    browser_query = apply_browser_activity_date_filter(browser_query, start_date, end_date)
    
    browser_activities = browser_query.all()
    
    # Query idle sessions
    idle_query = (
        db.query(IdleSession)
        .filter(
            IdleSession.organization_id == user.organization_id,
            IdleSession.user_id == user.id,
        )
    )
    
    # Apply date filter
    idle_query = apply_idle_session_date_filter(idle_query, start_date, end_date)
    
    idle_sessions = idle_query.all()
    
    # Convert to unified timeline items
    timeline_items = []
    
    for activity in browser_activities:
        # Dynamically reclassify using canonical classification service
        # This ensures consistent classification even for old records with stale values
        if activity.website_domain:
            current_category, current_productivity = classification_service.classify_website(
                activity.website_domain
            )
            logger.info(f"Unified timeline reclassification: {activity.website_domain} -> category={current_category}, productivity={current_productivity}")
        else:
            # Fallback to stored values if domain is missing
            current_category = activity.website_category
            current_productivity = activity.productivity_classification
            logger.info(f"Unified timeline fallback (no domain): category={current_category}, productivity={current_productivity}")
        
        timeline_items.append(UnifiedTimelineItem(
            type="activity",
            id=activity.id,
            organization_id=activity.organization_id,
            user_id=activity.user_id,
            start_time=activity.session_start_time,
            end_time=activity.session_end_time,
            duration_seconds=activity.duration_seconds,
            created_at=activity.created_at,
            updated_at=activity.updated_at,
            browser_name=activity.browser_name,
            website_url=activity.website_url,
            website_domain=activity.website_domain,
            page_title=activity.page_title,
            website_category=current_category,
            productivity_classification=current_productivity,
            username=activity.username,
        ))
    
    for session in idle_sessions:
        timeline_items.append(UnifiedTimelineItem(
            type="idle",
            id=session.id,
            organization_id=session.organization_id,
            user_id=session.user_id,
            start_time=session.idle_start_time,
            end_time=session.idle_end_time,
            duration_seconds=session.duration_seconds,
            created_at=session.created_at,
            updated_at=session.updated_at,
            idle_start_time=session.idle_start_time,
            idle_end_time=session.idle_end_time,
        ))
    
    # Sort by start time descending
    timeline_items.sort(key=lambda x: x.start_time, reverse=True)
    
    # Apply pagination
    return timeline_items[offset:offset + limit]


def get_organization_unified_timeline(
    db: Session,
    user: User,
    limit: int = 100,
    offset: int = 0,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> list[UnifiedTimelineItem]:
    """
    Retrieves a unified chronological timeline of browser activities and idle sessions for the organization.
    
    Only accessible by admins. Returns all activities and idle sessions across the organization.
    Each item includes a 'type' field to distinguish between 'activity' and 'idle'.
    Includes employee information from User table.
    
    Args:
        db: Database session
        user: Authenticated user (must be admin)
        limit: Maximum number of records to return
        offset: Number of records to skip
        start_date: Optional start date filter
        end_date: Optional end date filter
        
    Returns:
        List of unified timeline items for the organization
    """
    if user.organization_id is None:
        return []
    
    # Query browser activities for organization with User join
    browser_query = (
        db.query(BrowserActivity, User)
        .join(User, BrowserActivity.user_id == User.id)
        .filter(BrowserActivity.organization_id == user.organization_id)
    )
    
    # Apply date filter
    browser_query = apply_browser_activity_date_filter(browser_query, start_date, end_date)
    
    browser_activities = browser_query.all()
    
    # Query idle sessions for organization with User join
    idle_query = (
        db.query(IdleSession, User)
        .join(User, IdleSession.user_id == User.id)
        .filter(IdleSession.organization_id == user.organization_id)
    )
    
    # Apply date filter
    idle_query = apply_idle_session_date_filter(idle_query, start_date, end_date)
    
    idle_sessions = idle_query.all()
    
    # Convert to unified timeline items
    timeline_items = []
    
    for activity, user_obj in browser_activities:
        # Dynamically reclassify using canonical classification service
        # This ensures consistent classification even for old records with stale values
        if activity.website_domain:
            current_category, current_productivity = classification_service.classify_website(
                activity.website_domain
            )
            logger.info(f"Org unified timeline reclassification: {activity.website_domain} -> category={current_category}, productivity={current_productivity}")
        else:
            # Fallback to stored values if domain is missing
            current_category = activity.website_category
            current_productivity = activity.productivity_classification
            logger.info(f"Org unified timeline fallback (no domain): category={current_category}, productivity={current_productivity}")
        
        timeline_items.append(UnifiedTimelineItem(
            type="activity",
            id=activity.id,
            organization_id=activity.organization_id,
            user_id=activity.user_id,
            start_time=activity.session_start_time,
            end_time=activity.session_end_time,
            duration_seconds=activity.duration_seconds,
            created_at=activity.created_at,
            updated_at=activity.updated_at,
            browser_name=activity.browser_name,
            website_url=activity.website_url,
            website_domain=activity.website_domain,
            page_title=activity.page_title,
            website_category=current_category,
            productivity_classification=current_productivity,
            username=user_obj.full_name,
            employee_name=user_obj.full_name if user_obj else None,
            employee_email=user_obj.email if user_obj else None,
        ))
    
    for session, user_obj in idle_sessions:
        timeline_items.append(UnifiedTimelineItem(
            type="idle",
            id=session.id,
            organization_id=session.organization_id,
            user_id=session.user_id,
            start_time=session.idle_start_time,
            end_time=session.idle_end_time,
            duration_seconds=session.duration_seconds,
            created_at=session.created_at,
            updated_at=session.updated_at,
            employee_name=user_obj.full_name if user_obj else None,
            employee_email=user_obj.email if user_obj else None,
        ))
    
    # Sort by start time descending
    timeline_items.sort(key=lambda x: x.start_time, reverse=True)
    
    # Apply pagination
    return timeline_items[offset:offset + limit]

