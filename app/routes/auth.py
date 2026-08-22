from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.core.security import create_access_token
from app.dependencies.deps import get_current_user, get_db
from app.middleware.rate_limit import limiter
from app.models.models import User
from app.schemas.schemas import (
    AdminRegisterRequest,
    LogoutRequest,
    OnboardingSetup,
    RefreshTokenRequest,
    Token,
    TokenWithRefresh,
    UserResponse,
    InvitationValidationResponse,
)
from app.services.auth import authenticate_user, register_bootstrap_admin
from app.services.invitation import process_onboarding_setup
from app.services.refresh_token_service import refresh_token_service
from app.models.models import Invitation, Organization

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/hour")
def register(request: Request, user_in: AdminRegisterRequest, db: Session = Depends(get_db)):
    """
    Bootstrap registration for the first platform administrator only.
    Employee accounts must onboard via invitation (POST /auth/complete-setup).
    """
    return register_bootstrap_admin(
        db=db,
        email=user_in.email,
        full_name=user_in.full_name,
        password=user_in.password,
    )


@router.post("/login", response_model=TokenWithRefresh)
@limiter.limit("10/minute")
def login(request: Request, form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """
    OAuth2-compatible login returning JWT access token and refresh token.
    
    Returns both access token (short-lived) and refresh token (long-lived, 7 days).
    Use refresh token to obtain new access tokens without re-authentication.
    """
    print(f"[AUTH] Login attempt - email: {form_data.username}")
    user = authenticate_user(db, email=form_data.username, password=form_data.password)
    if not user:
        print(f"[AUTH] Login failed - user not found or invalid password for email: {form_data.username}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Check if user account is inactive
    if not user.is_active:
        print(f"[AUTH] Login failed - account inactive for user_id: {user.id}, email: {user.email}")
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is currently inactive. Please contact your administrator for assistance.",
        )

    print(f"[AUTH] User authenticated - user_id: {user.id}, email: {user.email}")
    access_token = create_access_token(
        subject=user.email,
        role=user.role,
        user_id=user.id,
    )
    print(f"[AUTH] Access token created - token_length: {len(access_token)}")
    
    # Create refresh token
    refresh_token = refresh_token_service.create_refresh_token(db, user)
    print(f"[AUTH] Refresh token created")

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer"
    }


@router.get("/me", response_model=UserResponse)
def read_users_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Retrieves the profile of the currently authenticated user."""
    # Eager load organization relationship
    from sqlalchemy.orm import joinedload
    user_with_org = db.query(User).options(joinedload(User.organization)).filter(User.id == current_user.id).first()
    return user_with_org


@router.post("/complete-setup", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/hour")
def complete_setup(request: Request, setup_in: OnboardingSetup, db: Session = Depends(get_db)):
    """Completes onboarding for an invited employee using a secure invitation token."""
    return process_onboarding_setup(db=db, setup_in=setup_in)


@router.get("/invitations/validate", response_model=InvitationValidationResponse)
def validate_invitation(token: str, db: Session = Depends(get_db)):
    """
    Validates an invitation token and returns safe invitation information.
    Used by the frontend setup page to pre-fill information before the user completes setup.
    """
    from app.services.invitation import _ensure_utc_aware
    from datetime import datetime, timezone
    
    invitation = (
        db.query(Invitation)
        .filter(Invitation.invitation_token == token, Invitation.is_deleted == False)
        .first()
    )

    if not invitation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid invitation token.",
        )

    if invitation.is_used:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This invitation has already been used.",
        )

    if _ensure_utc_aware(invitation.expires_at) < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This invitation has expired.",
        )

    org = db.query(Organization).filter(Organization.id == invitation.organization_id).first()
    if not org:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found.",
        )

    return {
        "valid": True,
        "email": invitation.email,
        "role": invitation.role,
        "organization_name": org.organization_name,
        "expires_at": invitation.expires_at,
    }


@router.post("/refresh", response_model=TokenWithRefresh)
@limiter.limit("20/minute")
def refresh(request: Request, refresh_in: RefreshTokenRequest, db: Session = Depends(get_db)):
    """
    Refresh access token using refresh token.
    
    Implements token rotation: old refresh token is invalidated and a new one is issued.
    Returns both new access token and new refresh token.
    """
    try:
        # Rotate refresh token (verifies old token, issues new one)
        new_refresh_token, db_token = refresh_token_service.rotate_refresh_token(
            db=db,
            old_raw_token=refresh_in.refresh_token,
        )
        
        # Create new access token
        user = db_token.user
        access_token = create_access_token(
            subject=user.email,
            role=user.role,
            user_id=user.id,
        )
        
        return {
            "access_token": access_token,
            "refresh_token": new_refresh_token,
            "token_type": "bearer"
        }
    except HTTPException:
        # Re-raise HTTP exceptions from the service
        raise
    except Exception as e:
        # Log unexpected errors
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to refresh token",
        )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit("20/minute")
def logout(
    request: Request,
    logout_in: LogoutRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Logout by revoking the refresh token.
    
    If refresh_token is provided, revokes that specific token.
    If not provided, revokes all refresh tokens for the authenticated user.
    """
    if logout_in.refresh_token:
        # Revoke specific token
        try:
            refresh_token_service.revoke_refresh_token(db, logout_in.refresh_token)
        except HTTPException:
            # If token is invalid, still return success (idempotent logout)
            pass
    else:
        # Revoke all tokens for the user
        refresh_token_service.revoke_all_user_tokens(db, current_user)
    
    return None
