from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.models.admin import AdminUser
from app.schemas.auth import (
    AdminCreateRequest,
    AdminProfile,
    AdminProfileUpdate,
    AdminUserUpdateRequest,
    ChangePasswordRequest,
    ChangePasswordResponse,
    MessageResponse,
)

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
                detail="An admin account with this username already exists.",
            )

    if email is not None:
        query = db.query(AdminUser).filter(AdminUser.email == email.lower())
        if exclude_admin_id is not None:
            query = query.filter(AdminUser.id != exclude_admin_id)
        if query.first():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An admin account with this email address already exists.",
            )


@router.get("/profile", response_model=AdminProfile)
def get_admin_profile(
    current_admin: AdminUser = Depends(get_current_admin),
) -> AdminProfile:
    """Return the current admin's profile details."""
    return AdminProfile.model_validate(current_admin)


@router.put("/profile", response_model=AdminProfile)
def update_admin_profile(
    payload: AdminProfileUpdate,
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminProfile:
    """Update the authenticated admin's username, email, and optional full name."""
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

    db.commit()
    db.refresh(current_admin)
    return AdminProfile.model_validate(current_admin)


@router.post("/change-password", response_model=ChangePasswordResponse)
def change_password(
    payload: ChangePasswordRequest,
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> ChangePasswordResponse:
    """Validate current password, update to Argon2 hash, revoke old tokens, and return a fresh JWT."""
    if not verify_password(payload.current_password, current_admin.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    current_admin.hashed_password = hash_password(payload.new_password)
    current_admin.token_version += 1  # Revoke all prior tokens/sessions
    db.commit()
    db.refresh(current_admin)

    new_token = create_access_token(
        subject=str(current_admin.id),
        extra_claims={
            "username": current_admin.username,
            "role": current_admin.role,
            "tv": current_admin.token_version,
        },
    )
    return ChangePasswordResponse(
        message="Password updated successfully. Previous sessions have been revoked.",
        access_token=new_token,
    )


@router.post("/create", response_model=AdminProfile, status_code=status.HTTP_201_CREATED)
def create_admin_user(
    payload: AdminCreateRequest,
    db: Session = Depends(get_db),
) -> AdminProfile:
    """Create a new administrator account using Argon2 password hashing."""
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
        role="admin",
        is_active=True,
    )
    db.add(new_admin)
    db.commit()
    db.refresh(new_admin)
    return AdminProfile.model_validate(new_admin)


@router.get("/users", response_model=List[AdminProfile])
def list_admin_users(db: Session = Depends(get_db)) -> List[AdminProfile]:
    """List all administrator accounts."""
    admins = db.query(AdminUser).order_by(AdminUser.created_at.desc()).all()
    return [AdminProfile.model_validate(item) for item in admins]


@router.put("/users/{admin_id}", response_model=AdminProfile)
def update_admin_user(
    admin_id: UUID,
    payload: AdminUserUpdateRequest,
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminProfile:
    """Update another admin's username, email, full name, or active status."""
    target = db.query(AdminUser).filter(AdminUser.id == admin_id).first()
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Admin user not found.",
        )

    update_data = payload.model_dump(exclude_unset=True)

    _check_unique_username_and_email(
        db,
        username=update_data.get("username"),
        email=str(update_data["email"]) if "email" in update_data and update_data["email"] is not None else None,
        exclude_admin_id=target.id,
    )

    if "is_active" in update_data and update_data["is_active"] is False:
        if target.id == current_admin.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot deactivate your own active admin account.",
            )
        active_count = db.query(AdminUser).filter(AdminUser.is_active.is_(True)).count()
        if target.is_active and active_count <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="At least one active admin account must remain.",
            )
        target.token_version += 1  # Immediately invalidate active tokens for deactivated admin

    for key, value in update_data.items():
        if key == "email" and value is not None:
            setattr(target, key, str(value).lower())
        elif value is not None:
            setattr(target, key, value)

    db.commit()
    db.refresh(target)
    return AdminProfile.model_validate(target)


@router.delete("/users/{admin_id}", response_model=MessageResponse)
def delete_admin_user(
    admin_id: UUID,
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Delete an administrator account (self-deletion and deleting the last active admin are blocked)."""
    target = db.query(AdminUser).filter(AdminUser.id == admin_id).first()
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Admin user not found.",
        )

    if target.id == current_admin.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot delete your own currently logged-in admin account.",
        )

    if target.is_active:
        active_count = db.query(AdminUser).filter(AdminUser.is_active.is_(True)).count()
        if active_count <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot delete the last active admin account.",
            )

    username = target.username
    db.delete(target)
    db.commit()
    return MessageResponse(message=f"Admin account '{username}' deleted successfully.")
