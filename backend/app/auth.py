"""Checks the Supabase login token that React sends with every request."""

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

from app.config import settings

bearer = HTTPBearer(auto_error=False)

# Newer Supabase projects sign tokens with public/private keys, published at this address
_jwks_client = PyJWKClient(f"{settings.supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json")


def _decode(token: str) -> dict:
    algorithm = jwt.get_unverified_header(token).get("alg")

    if algorithm == "HS256":
        # Older projects sign tokens with a shared secret
        if not settings.supabase_jwt_secret:
            raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR, "SUPABASE_JWT_SECRET is not set")
        key = settings.supabase_jwt_secret
    else:
        key = _jwks_client.get_signing_key_from_jwt(token).key

    return jwt.decode(token, key, algorithms=[algorithm], audience="authenticated")


def current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)) -> dict:
    """Use as a dependency: any endpoint with this needs a valid login."""
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not logged in")
    try:
        return _decode(credentials.credentials)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expired, please log in again")
    except jwt.PyJWTError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid login token")
