"""
Analytics router for FocusGuard.

Provides REST endpoints for user and organization analytics.
Separates analytics from telemetry ingestion.
"""
from datetime import date, datetime, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, Query, Request, status, HTTPException
from sqlalchemy.orm import Session

from app.dependencies.deps import get_current_admin, get_current_user, get_db
from app.middleware.rate_limit import limiter
from app.models.models import User
from app.analytics.services.analytics_service import (
    get_user_summary,
    get_user_productivity,
    get_user_category_breakdown,
    get_user_domain_breakdown,
    get_user_timeline,
    get_org_summary,
    get_org_productivity,
    get_org_category_breakdown,
    get_org_domain_breakdown,
    get_org_employee_rankings,
    get_org_trends,
    get_user_hourly_analytics,
)
from app.analytics.schemas.analytics_schemas import (
    UserSummaryResponseV2,
    ProductivityBreakdown,
    CategoryBreakdown,
    DomainBreakdown,
    Timeline,
    OrganizationSummaryResponseV2,
    EmployeeRankings,
    Trends,
    HourlyAnalyticsResponse,
)

router = APIRouter(prefix="/analytics/v2", tags=["Analytics"])


# User Analytics Endpoints


@router.get("/me/summary", response_model=UserSummaryResponseV2)
@limiter.limit("60/minute")
def get_me_summary(
    request: Request,
    start_date: Optional[str] = Query(default=None, description="Filter from this date (ISO-8601 format: YYYY-MM-DD)"),
    end_date: Optional[str] = Query(default=None, description="Filter until this date (ISO-8601 format: YYYY-MM-DD)"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get analytics summary for the authenticated user.
    
    Returns summary metrics, productivity breakdown, category breakdown,
    domain breakdown, and focus score.
    
    Authentication: JWT token required (Bearer token)
    Organization: Automatically filtered by user's organization
    Rate Limiting: 60 requests per minute per IP
    """
    parsed_start, parsed_end = _parse_date_filter(start_date, end_date)
    return get_user_summary(db, current_user, parsed_start, parsed_end)


@router.get("/me/productivity", response_model=ProductivityBreakdown)
@limiter.limit("60/minute")
def get_me_productivity(
    request: Request,
    start_date: Optional[str] = Query(default=None, description="Filter from this date (ISO-8601 format: YYYY-MM-DD)"),
    end_date: Optional[str] = Query(default=None, description="Filter until this date (ISO-8601 format: YYYY-MM-DD)"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get productivity breakdown for the authenticated user.
    
    Returns productive, neutral, and non-productive time with percentages.
    
    Authentication: JWT token required (Bearer token)
    Organization: Automatically filtered by user's organization
    Rate Limiting: 60 requests per minute per IP
    """
    parsed_start, parsed_end = _parse_date_filter(start_date, end_date)
    return get_user_productivity(db, current_user, parsed_start, parsed_end)


@router.get("/me/today", response_model=UserSummaryResponseV2)
@limiter.limit("60/minute")
def get_me_today(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get today's analytics summary for the authenticated user.
    
    Returns summary metrics for the current calendar day only.
    This endpoint is specifically for the "Today's Productivity" section
    on the Employee Dashboard.
    
    Authentication: JWT token required (Bearer token)
    Organization: Automatically filtered by user's organization
    Rate Limiting: 60 requests per minute per IP
    """
    from datetime import datetime
    today = date.today()
    return get_user_summary(db, current_user, today, today)


@router.get("/me/hourly", response_model=HourlyAnalyticsResponse)
@limiter.limit("60/minute")
def get_me_hourly(
    request: Request,
    target_date: Optional[str] = Query(default=None, description="Target date (ISO-8601 format: YYYY-MM-DD), defaults to today"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get hourly analytics for the authenticated user.
    
    Returns analytics data grouped by hour for the specified date.
    This endpoint is specifically for the "Hourly Productivity Trend" chart
    on the Employee Dashboard.
    
    Authentication: JWT token required (Bearer token)
    Organization: Automatically filtered by user's organization
    Rate Limiting: 60 requests per minute per IP
    """
    parsed_date = None
    if target_date:
        try:
            parsed_date = date.fromisoformat(target_date)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid target_date format: {target_date}. Expected ISO-8601 format (YYYY-MM-DD)."
            )
    
    return get_user_hourly_analytics(db, current_user, parsed_date)


@router.get("/me/categories", response_model=CategoryBreakdown)
@limiter.limit("60/minute")
def get_me_categories(
    request: Request,
    start_date: Optional[str] = Query(default=None, description="Filter from this date (ISO-8601 format: YYYY-MM-DD)"),
    end_date: Optional[str] = Query(default=None, description="Filter until this date (ISO-8601 format: YYYY-MM-DD)"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get category breakdown for the authenticated user.
    
    Returns website categories with duration, percentage, and session count.
    
    Authentication: JWT token required (Bearer token)
    Organization: Automatically filtered by user's organization
    Rate Limiting: 60 requests per minute per IP
    """
    parsed_start, parsed_end = _parse_date_filter(start_date, end_date)
    return get_user_category_breakdown(db, current_user, parsed_start, parsed_end)


@router.get("/me/domains", response_model=DomainBreakdown)
@limiter.limit("60/minute")
def get_me_domains(
    request: Request,
    limit: int = Query(default=10, ge=1, le=50, description="Maximum number of domains to return"),
    start_date: Optional[str] = Query(default=None, description="Filter from this date (ISO-8601 format: YYYY-MM-DD)"),
    end_date: Optional[str] = Query(default=None, description="Filter until this date (ISO-8601 format: YYYY-MM-DD)"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get domain breakdown for the authenticated user.
    
    Returns most used domains with duration and session count.
    
    Authentication: JWT token required (Bearer token)
    Organization: Automatically filtered by user's organization
    Rate Limiting: 60 requests per minute per IP
    """
    parsed_start, parsed_end = _parse_date_filter(start_date, end_date)
    return get_user_domain_breakdown(db, current_user, parsed_start, parsed_end, limit)


@router.get("/me/timeline", response_model=Timeline)
@limiter.limit("60/minute")
def get_me_timeline(
    request: Request,
    limit: int = Query(default=100, ge=1, le=500, description="Maximum number of timeline items to return"),
    start_date: Optional[str] = Query(default=None, description="Filter from this date (ISO-8601 format: YYYY-MM-DD)"),
    end_date: Optional[str] = Query(default=None, description="Filter until this date (ISO-8601 format: YYYY-MM-DD)"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get timeline for the authenticated user.
    
    Returns chronological browser activity sessions suitable for charts.
    
    Authentication: JWT token required (Bearer token)
    Organization: Automatically filtered by user's organization
    Rate Limiting: 60 requests per minute per IP
    """
    parsed_start, parsed_end = _parse_date_filter(start_date, end_date)
    return get_user_timeline(db, current_user, parsed_start, parsed_end, limit)


@router.get("/me/trends")
@limiter.limit("60/minute")
def get_me_trends(
    request: Request,
    start_date: Optional[str] = Query(default=None, description="Filter from this date (ISO-8601 format: YYYY-MM-DD)"),
    end_date: Optional[str] = Query(default=None, description="Filter until this date (ISO-8601 format: YYYY-MM-DD)"),
    include_previous: bool = Query(default=False, description="Include previous week data for comparison"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get daily trends for the authenticated user.
    
    Returns daily productivity data grouped by date for the specified date range.
    This is useful for weekly performance analysis and trend visualization.
    
    Authentication: JWT token required (Bearer token)
    Organization: Automatically filtered by user's organization
    Rate Limiting: 60 requests per minute per IP
    """
    from app.analytics.queries.analytics_queries import get_trends_query
    from app.analytics.utils.focus_score import calculate_focus_score
    
    parsed_start, parsed_end = _parse_date_filter(start_date, end_date)
    
    if current_user.organization_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User must belong to an organization"
        )
    
    # Get trends data (productive_time, total_active_time, idle_time grouped by date)
    trends_data = get_trends_query(db, current_user.organization_id, current_user.id, parsed_start, parsed_end)
    
    # Convert to response format
    daily_data = []
    for date_str, productive_time, total_active_time, idle_time in trends_data:
        productivity_score = (productive_time / total_active_time * 100) if total_active_time > 0 else 0
        focus_score = calculate_focus_score(productive_time, total_active_time)
        
        daily_data.append({
            "date": date_str.isoformat(),
            "productive_time": productive_time,
            "total_active_time": total_active_time,
            "productivity_score": round(productivity_score, 2),
            "focus_score": round(focus_score, 2),
            "idle_time": idle_time
        })
    
    response = {"daily_data": daily_data}
    
    # Add previous week data if requested
    if include_previous and parsed_start and parsed_end:
        # Calculate previous week date range
        days_diff = (parsed_end - parsed_start).days
        prev_start = parsed_start - timedelta(days=days_diff + 7)
        prev_end = parsed_start - timedelta(days=7)
        
        prev_trends_data = get_trends_query(db, current_user.organization_id, current_user.id, prev_start, prev_end)
        
        previous_data = {}
        for date_str, productive_time, total_active_time, idle_time in prev_trends_data:
            productivity_score = (productive_time / total_active_time * 100) if total_active_time > 0 else 0
            focus_score = calculate_focus_score(productive_time, total_active_time)
            
            # Get day of week for matching
            day_of_week = date_str.weekday()
            
            previous_data[day_of_week] = {
                "productivity_score": round(productivity_score, 2),
                "focus_score": round(focus_score, 2),
                "idle_time": idle_time
            }
        
        response["previous_week_data"] = previous_data
    
    return response


# Organization Analytics Endpoints


@router.get("/org/summary", response_model=OrganizationSummaryResponseV2)
@limiter.limit("60/minute")
def get_org_summary_endpoint(
    request: Request,
    start_date: Optional[str] = Query(default=None, description="Filter from this date (ISO-8601 format: YYYY-MM-DD)"),
    end_date: Optional[str] = Query(default=None, description="Filter until this date (ISO-8601 format: YYYY-MM-DD)"),
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """
    Get organization analytics summary for the authenticated admin.
    
    Returns summary metrics, productivity breakdown, category breakdown,
    domain breakdown, and employee count.
    
    Authentication: JWT token required (Bearer token)
    Organization: Automatically filtered by admin's organization
    Rate Limiting: 60 requests per minute per IP
    """
    parsed_start, parsed_end = _parse_date_filter(start_date, end_date)
    return get_org_summary(db, current_admin, parsed_start, parsed_end)


@router.get("/org/productivity", response_model=ProductivityBreakdown)
@limiter.limit("60/minute")
def get_org_productivity_endpoint(
    request: Request,
    start_date: Optional[str] = Query(default=None, description="Filter from this date (ISO-8601 format: YYYY-MM-DD)"),
    end_date: Optional[str] = Query(default=None, description="Filter until this date (ISO-8601 format: YYYY-MM-DD)"),
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """
    Get productivity breakdown for the organization.
    
    Returns productive, neutral, and non-productive time with percentages.
    
    Authentication: JWT token required (Bearer token)
    Authorization: ADMIN role required
    Organization: Automatically filtered by admin's organization
    Rate Limiting: 60 requests per minute per IP
    """
    parsed_start, parsed_end = _parse_date_filter(start_date, end_date)
    return get_org_productivity(db, current_admin, parsed_start, parsed_end)


@router.get("/org/categories", response_model=CategoryBreakdown)
@limiter.limit("60/minute")
def get_org_categories_endpoint(
    request: Request,
    start_date: Optional[str] = Query(default=None, description="Filter from this date (ISO-8601 format: YYYY-MM-DD)"),
    end_date: Optional[str] = Query(default=None, description="Filter until this date (ISO-8601 format: YYYY-MM-DD)"),
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """
    Get category breakdown for the organization.
    
    Returns website categories with duration, percentage, and session count.
    
    Authentication: JWT token required (Bearer token)
    Authorization: ADMIN role required
    Organization: Automatically filtered by admin's organization
    Rate Limiting: 60 requests per minute per IP
    """
    parsed_start, parsed_end = _parse_date_filter(start_date, end_date)
    return get_org_category_breakdown(db, current_admin, parsed_start, parsed_end)


@router.get("/org/domains", response_model=DomainBreakdown)
@limiter.limit("60/minute")
def get_org_domains_endpoint(
    request: Request,
    limit: int = Query(default=10, ge=1, le=50, description="Maximum number of domains to return"),
    start_date: Optional[str] = Query(default=None, description="Filter from this date (ISO-8601 format: YYYY-MM-DD)"),
    end_date: Optional[str] = Query(default=None, description="Filter until this date (ISO-8601 format: YYYY-MM-DD)"),
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """
    Get domain breakdown for the organization.
    
    Returns most used domains with duration and session count.
    
    Authentication: JWT token required (Bearer token)
    Authorization: ADMIN role required
    Organization: Automatically filtered by admin's organization
    Rate Limiting: 60 requests per minute per IP
    """
    parsed_start, parsed_end = _parse_date_filter(start_date, end_date)
    return get_org_domain_breakdown(db, current_admin, parsed_start, parsed_end, limit)


@router.get("/org/employees", response_model=EmployeeRankings)
@limiter.limit("60/minute")
def get_org_employees_endpoint(
    request: Request,
    limit: int = Query(default=10, ge=1, le=50, description="Maximum number of employees to return"),
    start_date: Optional[str] = Query(default=None, description="Filter from this date (ISO-8601 format: YYYY-MM-DD)"),
    end_date: Optional[str] = Query(default=None, description="Filter until this date (ISO-8601 format: YYYY-MM-DD)"),
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """
    Get employee rankings for the organization.
    
    Returns employees ranked by focus score.
    
    Authentication: JWT token required (Bearer token)
    Authorization: ADMIN role required
    Organization: Automatically filtered by admin's organization
    Rate Limiting: 60 requests per minute per IP
    """
    parsed_start, parsed_end = _parse_date_filter(start_date, end_date)
    return get_org_employee_rankings(db, current_admin, parsed_start, parsed_end, limit)


@router.get("/org/trends", response_model=Trends)
@limiter.limit("60/minute")
def get_org_trends_endpoint(
    request: Request,
    start_date: Optional[str] = Query(default=None, description="Filter from this date (ISO-8601 format: YYYY-MM-DD)"),
    end_date: Optional[str] = Query(default=None, description="Filter until this date (ISO-8601 format: YYYY-MM-DD)"),
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """
    Get trends for the organization.
    
    Returns trend data points grouped by date with focus scores.
    
    Authentication: JWT token required (Bearer token)
    Authorization: ADMIN role required
    Organization: Automatically filtered by admin's organization
    Rate Limiting: 60 requests per minute per IP
    """
    parsed_start, parsed_end = _parse_date_filter(start_date, end_date)
    return get_org_trends(db, current_admin, parsed_start, parsed_end)


def _parse_date_filter(start_date: Optional[str], end_date: Optional[str]) -> tuple[Optional[date], Optional[date]]:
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
