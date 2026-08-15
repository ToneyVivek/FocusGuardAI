from slowapi import Limiter
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from fastapi import Request, status
from fastapi.responses import JSONResponse

import logging

logger = logging.getLogger(__name__)

# Initialize rate limiter with in-memory storage
# Exempt OPTIONS requests (CORS preflight) from rate limiting
def get_remote_address_exempt_options(request: Request):
    """Get remote address, but exempt OPTIONS requests from rate limiting."""
    if request.method == "OPTIONS":
        return None  # This will exempt the request from rate limiting
    return get_remote_address(request)

limiter = Limiter(key_func=get_remote_address_exempt_options)


def custom_rate_limit_exceeded_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    """Custom handler for rate limit exceeded errors."""
    logger.warning(
        "Rate limit exceeded for %s: %s",
        get_remote_address(request),
        exc.detail,
    )
    return JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content={"detail": "Too many requests. Please try again later."},
    )
