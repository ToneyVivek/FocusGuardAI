from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.dependencies.deps import get_current_admin, get_db
from app.models.models import User

router = APIRouter(prefix="/organizations", tags=["Organizations"])


# Organization creation is now handled by Super Admin only via /super-admin/organizations
# This endpoint has been removed to enforce the new architecture where only Super Admin creates organizations
