
"""Checks the Supabase login token that React sends with every request."""

import logging

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

from app.config import settings

logger = logging.getLogger(__name__)

bearer = HTTPBearer(auto_error=False)

_jwks_client = PyJWKClient(
    f"{settings.supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
)


def _decode(token: str) -> dict:
    algorithm = jwt.get_unverified_header(token).get("alg")

    if algorithm == "HS256":
        if not settings.supabase_jwt_secret:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="SUPABASE_JWT_SECRET is not set",
            )
        key = settings.supabase_jwt_secret
    else:
        key = _jwks_client.get_signing_key_from_jwt(token).key

    return jwt.decode(
        token,
        key,
        algorithms=[algorithm],
        audience="authenticated",
    )


def current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> dict:
    """Validate the Supabase access token."""
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not logged in",
        )

    try:
        return _decode(credentials.credentials)

    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired, please log in again",
        )

    except jwt.PyJWTError as exc:
        logger.warning(
            "Supabase token validation failed: %s: %s",
            type(exc).__name__,
            exc,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid login token",
        )
