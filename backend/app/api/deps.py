import uuid

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.admin import VALID_ROLES, AdminUser
from app.models.security_settings import SecuritySettings

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def get_current_admin(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> AdminUser:
    """Validate Bearer JWT, token_version, active role, and single-Owner session lock."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate authentication credentials.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = decode_access_token(token)
        admin_id_str = payload.get("sub")
        token_version = payload.get("tv")
        jti = payload.get("jti")
        if not admin_id_str:
            raise credentials_exception
        admin_id = uuid.UUID(admin_id_str)
    except (jwt.PyJWTError, ValueError):
        raise credentials_exception

    admin = db.query(AdminUser).filter(AdminUser.id == admin_id).first()
    if not admin or not admin.is_active:
        raise credentials_exception

    if token_version != admin.token_version:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired or been revoked. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if admin.role not in VALID_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator role privileges are required.",
        )

    # Prevent multiple people from sharing the Owner login simultaneously
    if admin.role == "OWNER":
        sec_settings = db.query(SecuritySettings).filter(SecuritySettings.id == 1).first()
        enforce_single = sec_settings.enforce_owner_single_session if sec_settings else True
        if enforce_single and admin.active_session_jti and jti != admin.active_session_jti:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Owner session invalidated because another Owner login occurred.",
                headers={"WWW-Authenticate": "Bearer"},
            )

    return admin


def require_owner(current_admin: AdminUser = Depends(get_current_admin)) -> AdminUser:
    """Restrict endpoint strictly to the OWNER role."""
    if current_admin.role != "OWNER":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the primary Owner can perform this action.",
        )
    return current_admin


def require_manager_or_owner(
    current_admin: AdminUser = Depends(get_current_admin),
) -> AdminUser:
    """Allow OWNER and MANAGER_ADMIN; block STAFF from restricted operations."""
    if current_admin.role not in {"OWNER", "MANAGER_ADMIN"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Manager Admin or Owner privileges are required for this action.",
        )
    return current_admin
