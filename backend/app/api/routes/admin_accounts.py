import uuid
from datetime import timedelta
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin, require_owner
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.models.activity_log import AdminActivityLog
from app.models.admin import AdminUser
from app.models.security_settings import SecuritySettings
from app.schemas.auth import (
    ActivityLogListResponse,
    ActivityLogOut,
    AdminCreateRequest,
    AdminProfile,
    AdminProfileUpdate,
    AdminUserUpdateRequest,
    ChangePasswordRequest,
    ChangePasswordResponse,
    MessageResponse,
    SecuritySettingsOut,
    SecuritySettingsUpdate,
)
from app.services.audit import record_activity

router = APIRouter(
    tags=["Admin Account & Security"],
    dependencies=[Depends(get_current_admin)],
)


def _check_unique_username_and_email(
    db: Session,
    username: str | None = None,
    email: str | None = None,
    exclude_admin_id: UUID | None = None,
) -> None:
    if username is not None:
        query = db.query(AdminUser).filter(AdminUser.username == username)
        if exclude_admin_id is not None:
            query = query.filter(AdminUser.id != exclude_admin_id)
        if query.first():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this username already exists.",
            )

    if email is not None:
        query = db.query(AdminUser).filter(AdminUser.email == email.lower())
        if exclude_admin_id is not None:
            query = query.filter(AdminUser.id != exclude_admin_id)
        if query.first():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email address already exists.",
            )


def _get_or_create_security_settings(db: Session) -> SecuritySettings:
    sec = db.query(SecuritySettings).filter(SecuritySettings.id == 1).first()
    if sec is None:
        settings = get_settings()
        sec = SecuritySettings(
            id=1,
            owner_mfa_enabled=False,
            enforce_owner_single_session=True,
            session_expire_minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES,
            password_reset_expire_minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES,
        )
        db.add(sec)
        db.commit()
        db.refresh(sec)
    return sec


@router.get("/profile", response_model=AdminProfile)
def get_admin_profile(
    current_admin: AdminUser = Depends(get_current_admin),
) -> AdminProfile:
    """Return the current authenticated user's profile details."""
    return AdminProfile.model_validate(current_admin)


@router.put("/profile", response_model=AdminProfile)
def update_admin_profile(
    payload: AdminProfileUpdate,
    request: Request,
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminProfile:
    """Update the authenticated user's own username, email, and optional full name."""
    _check_unique_username_and_email(
        db,
        username=payload.username,
        email=str(payload.email),
        exclude_admin_id=current_admin.id,
    )

    current_admin.username = payload.username
    current_admin.email = str(payload.email).lower()
    if payload.full_name is not None:
        current_admin.full_name = payload.full_name

    record_activity(
        db,
        actor=current_admin,
        action="PROFILE_UPDATED",
        details=f"Updated own profile ({current_admin.username}, {current_admin.email}).",
        target_user_id=current_admin.id,
        target_username=current_admin.username,
        request=request,
    )
    db.commit()
    db.refresh(current_admin)
    return AdminProfile.model_validate(current_admin)


@router.post("/change-password", response_model=ChangePasswordResponse)
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> ChangePasswordResponse:
    """Validate current password, update to Argon2 hash, revoke old tokens, and return a fresh JWT."""
    if not verify_password(payload.current_password, current_admin.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    sec_settings = _get_or_create_security_settings(db)
    new_jti = uuid.uuid4().hex
    current_admin.hashed_password = hash_password(payload.new_password)
    current_admin.token_version += 1
    current_admin.active_session_jti = new_jti

    record_activity(
        db,
        actor=current_admin,
        action="PASSWORD_CHANGED",
        details="Changed own password and revoked previous sessions.",
        target_user_id=current_admin.id,
        target_username=current_admin.username,
        request=request,
    )
    db.commit()
    db.refresh(current_admin)

    new_token = create_access_token(
        subject=str(current_admin.id),
        extra_claims={
            "username": current_admin.username,
            "role": current_admin.role,
            "tv": current_admin.token_version,
            "jti": new_jti,
        },
        expires_delta=timedelta(minutes=sec_settings.session_expire_minutes),
    )
    return ChangePasswordResponse(
        message="Password updated successfully. Previous sessions have been revoked.",
        access_token=new_token,
    )


@router.post("/create", response_model=AdminProfile, status_code=status.HTTP_201_CREATED)
def create_admin_user(
    payload: AdminCreateRequest,
    request: Request,
    owner: AdminUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> AdminProfile:
    """OWNER ONLY: Create a new MANAGER_ADMIN or STAFF account with separate credentials."""
    _check_unique_username_and_email(
        db,
        username=payload.username,
        email=str(payload.email),
    )

    new_admin = AdminUser(
        username=payload.username,
        email=str(payload.email).lower(),
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name,
        role=payload.role,
        is_active=True,
    )
    db.add(new_admin)
    db.flush()

    record_activity(
        db,
        actor=owner,
        action="CREATE_ADMIN",
        details=f"Created account '{new_admin.username}' with role {new_admin.role}.",
        target_user_id=new_admin.id,
        target_username=new_admin.username,
        request=request,
    )
    db.commit()
    db.refresh(new_admin)
    return AdminProfile.model_validate(new_admin)


@router.get("/users", response_model=List[AdminProfile])
def list_admin_users(
    _: AdminUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> List[AdminProfile]:
    """OWNER ONLY: List all user accounts and their roles."""
    admins = db.query(AdminUser).order_by(AdminUser.created_at.asc()).all()
    return [AdminProfile.model_validate(item) for item in admins]


@router.put("/users/{admin_id}", response_model=AdminProfile)
def update_admin_user(
    admin_id: UUID,
    payload: AdminUserUpdateRequest,
    request: Request,
    owner: AdminUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> AdminProfile:
    """OWNER ONLY: Edit employee username/email/role or activate/deactivate account."""
    target = db.query(AdminUser).filter(AdminUser.id == admin_id).first()
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User account not found.",
        )

    update_data = payload.model_dump(exclude_unset=True)

    _check_unique_username_and_email(
        db,
        username=update_data.get("username"),
        email=(
            str(update_data["email"])
            if "email" in update_data and update_data["email"] is not None
            else None
        ),
        exclude_admin_id=target.id,
    )

    if target.role == "OWNER":
        if "role" in update_data and update_data["role"] is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The primary Owner role cannot be changed.",
            )
        if "is_active" in update_data and update_data["is_active"] is False:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot deactivate the primary Owner account.",
            )

    if "role" in update_data and update_data["role"] is not None and update_data["role"] != target.role:
        old_role = target.role
        target.role = update_data["role"]
        target.token_version += 1  # Force re-auth so JWT role claim stays accurate
        target.active_session_jti = None
        record_activity(
            db,
            actor=owner,
            action="CHANGE_ROLE",
            details=f"Changed role of '{target.username}' from {old_role} to {target.role}.",
            target_user_id=target.id,
            target_username=target.username,
            request=request,
        )

    if "is_active" in update_data and update_data["is_active"] is not None:
        new_active = update_data["is_active"]
        if new_active != target.is_active:
            target.is_active = new_active
            if not new_active:
                target.token_version += 1
                target.active_session_jti = None
            record_activity(
                db,
                actor=owner,
                action="ACTIVATE_ADMIN" if new_active else "DEACTIVATE_ADMIN",
                details=f"{'Activated' if new_active else 'Deactivated'} account '{target.username}'.",
                target_user_id=target.id,
                target_username=target.username,
                request=request,
            )

    profile_changed = False
    for key in ("username", "email", "full_name"):
        if key in update_data and update_data[key] is not None:
            val = str(update_data[key]).lower() if key == "email" else update_data[key]
            if getattr(target, key) != val:
                setattr(target, key, val)
                profile_changed = True

    if profile_changed:
        record_activity(
            db,
            actor=owner,
            action="UPDATE_ADMIN",
            details=f"Updated account details for '{target.username}' ({target.email}).",
            target_user_id=target.id,
            target_username=target.username,
            request=request,
        )

    db.commit()
    db.refresh(target)
    return AdminProfile.model_validate(target)


@router.delete("/users/{admin_id}", response_model=MessageResponse)
def delete_admin_user(
    admin_id: UUID,
    request: Request,
    owner: AdminUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """OWNER ONLY: Delete a MANAGER_ADMIN or STAFF account."""
    target = db.query(AdminUser).filter(AdminUser.id == admin_id).first()
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User account not found.",
        )

    if target.id == owner.id or target.role == "OWNER":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The primary Owner account cannot be deleted.",
        )

    target_id = target.id
    username = target.username
    target_role = target.role
    db.delete(target)
    record_activity(
        db,
        actor=owner,
        action="DELETE_ADMIN",
        details=f"Deleted {target_role} account '{username}'.",
        target_user_id=target_id,
        target_username=username,
        request=request,
    )
    db.commit()
    return MessageResponse(message=f"Account '{username}' deleted successfully.")


@router.post("/users/{admin_id}/revoke-session", response_model=MessageResponse)
def revoke_user_session(
    admin_id: UUID,
    request: Request,
    owner: AdminUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """OWNER ONLY: Immediately revoke all active JWT sessions for another Admin/Staff user."""
    target = db.query(AdminUser).filter(AdminUser.id == admin_id).first()
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User account not found.",
        )

    if target.id == owner.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Use Logout or Change Password to end your own Owner session.",
        )

    target.token_version += 1
    target.active_session_jti = None
    record_activity(
        db,
        actor=owner,
        action="REVOKE_SESSION",
        details=f"Revoked active sessions for '{target.username}' ({target.role}).",
        target_user_id=target.id,
        target_username=target.username,
        request=request,
    )
    db.commit()
    return MessageResponse(message=f"All active sessions for '{target.username}' have been revoked.")


@router.get("/security-settings", response_model=SecuritySettingsOut)
def get_security_settings(
    _: AdminUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> SecuritySettingsOut:
    """OWNER ONLY: View global security settings (MFA, single Owner session, token TTLs)."""
    sec = _get_or_create_security_settings(db)
    return SecuritySettingsOut.model_validate(sec)


@router.put("/security-settings", response_model=SecuritySettingsOut)
def update_security_settings(
    payload: SecuritySettingsUpdate,
    request: Request,
    owner: AdminUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> SecuritySettingsOut:
    """OWNER ONLY: Update global security settings including optional Owner Email MFA."""
    sec = _get_or_create_security_settings(db)
    update_data = payload.model_dump(exclude_unset=True)

    changes = []
    if "owner_mfa_enabled" in update_data and update_data["owner_mfa_enabled"] is not None:
        new_mfa = update_data["owner_mfa_enabled"]
        if sec.owner_mfa_enabled != new_mfa:
            sec.owner_mfa_enabled = new_mfa
            owner.mfa_enabled = new_mfa
            changes.append(f"Owner Email MFA={'enabled' if new_mfa else 'disabled'}")

    if (
        "enforce_owner_single_session" in update_data
        and update_data["enforce_owner_single_session"] is not None
    ):
        val = update_data["enforce_owner_single_session"]
        if sec.enforce_owner_single_session != val:
            sec.enforce_owner_single_session = val
            changes.append(f"Single Owner Session={'enforced' if val else 'relaxed'}")

    if "session_expire_minutes" in update_data and update_data["session_expire_minutes"] is not None:
        val = update_data["session_expire_minutes"]
        if sec.session_expire_minutes != val:
            sec.session_expire_minutes = val
            changes.append(f"Session expiry={val}m")

    if (
        "password_reset_expire_minutes" in update_data
        and update_data["password_reset_expire_minutes"] is not None
    ):
        val = update_data["password_reset_expire_minutes"]
        if sec.password_reset_expire_minutes != val:
            sec.password_reset_expire_minutes = val
            changes.append(f"Reset token expiry={val}m")

    sec.updated_by_id = owner.id
    record_activity(
        db,
        actor=owner,
        action="UPDATE_SECURITY_SETTINGS",
        details=(
            "Updated security settings: " + ", ".join(changes)
            if changes
            else "Reviewed and saved security settings."
        ),
        target_user_id=owner.id,
        target_username=owner.username,
        request=request,
    )
    db.commit()
    db.refresh(sec)
    return SecuritySettingsOut.model_validate(sec)


@router.get("/activity-logs", response_model=ActivityLogListResponse)
def get_activity_logs(
    action: Optional[str] = Query(None),
    actor_username: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    _: AdminUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> ActivityLogListResponse:
    """OWNER ONLY: View audit trail of account, role, security, and recruitment activity."""
    query = db.query(AdminActivityLog)
    if action and action.strip():
        query = query.filter(AdminActivityLog.action == action.strip())
    if actor_username and actor_username.strip():
        query = query.filter(AdminActivityLog.actor_username.ilike(f"%{actor_username.strip()}%"))

    total = query.count()
    items = (
        query.order_by(AdminActivityLog.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return ActivityLogListResponse(
        total=total,
        items=[ActivityLogOut.model_validate(item) for item in items],
    )
