from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    generate_reset_token,
    hash_password,
    hash_reset_token,
    needs_password_rehash,
    verify_password,
)
from app.models.admin import AdminUser
from app.models.password_reset import PasswordResetToken
from app.schemas.auth import (
    AdminProfile,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    MessageResponse,
    ResetPasswordRequest,
    TokenResponse,
)
from app.services.email import send_password_reset_email

router = APIRouter(tags=["Authentication"])


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Authenticate an admin by username or email and return a JWT token."""
    identifier = payload.username.strip()
    admin = (
        db.query(AdminUser)
        .filter(or_(AdminUser.username == identifier, AdminUser.email == identifier.lower()))
        .first()
    )
    if not admin or not verify_password(payload.password, admin.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )

    if not admin.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin account is inactive. Please contact a system administrator.",
        )

    if admin.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges are required.",
        )

    # Upgrade legacy bcrypt hashes to Argon2id seamlessly upon successful login
    if needs_password_rehash(admin.hashed_password):
        admin.hashed_password = hash_password(payload.password)
        db.commit()
        db.refresh(admin)

    token = create_access_token(
        subject=str(admin.id),
        extra_claims={
            "username": admin.username,
            "role": admin.role,
            "tv": admin.token_version,
        },
    )
    return TokenResponse(
        access_token=token,
        admin=AdminProfile.model_validate(admin),
    )


@router.get("/me", response_model=AdminProfile)
def get_me(current_admin: AdminUser = Depends(get_current_admin)) -> AdminProfile:
    """Return the currently authenticated admin profile."""
    return AdminProfile.model_validate(current_admin)


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(
    payload: ForgotPasswordRequest,
    db: Session = Depends(get_db),
) -> ForgotPasswordResponse:
    """Generate a single-use expiring reset token and email the reset link."""
    settings = get_settings()
    admin = (
        db.query(AdminUser)
        .filter(AdminUser.email == str(payload.email).lower())
        .first()
    )

    dev_reset_url = None
    if admin and admin.is_active:
        now = datetime.now(timezone.utc)
        # Invalidate any earlier unused reset tokens for this admin
        db.query(PasswordResetToken).filter(
            PasswordResetToken.admin_id == admin.id,
            PasswordResetToken.used_at.is_(None),
        ).update({"used_at": now})

        raw_token = generate_reset_token()
        reset_record = PasswordResetToken(
            admin_id=admin.id,
            token_hash=hash_reset_token(raw_token),
            expires_at=now + timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES),
        )
        db.add(reset_record)
        db.commit()

        reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/admin/reset-password?token={raw_token}"
        send_password_reset_email(admin.email, admin.username, reset_url)

        if settings.ENVIRONMENT.lower() == "development" and not settings.SMTP_ENABLED:
            dev_reset_url = reset_url

    return ForgotPasswordResponse(
        message="If an active admin account exists for that email, a password reset link has been sent.",
        dev_reset_url=dev_reset_url,
    )


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Validate a single-use reset token, update password with Argon2, and revoke prior sessions."""
    now = datetime.now(timezone.utc)
    token_hash = hash_reset_token(payload.token.strip())

    reset_record = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token_hash == token_hash)
        .first()
    )

    if not reset_record or reset_record.used_at is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or already used password reset token.",
        )

    expires_at = reset_record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password reset token has expired. Please request a new reset link.",
        )

    admin = db.query(AdminUser).filter(AdminUser.id == reset_record.admin_id).first()
    if not admin or not admin.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Account associated with this reset token is unavailable.",
        )

    admin.hashed_password = hash_password(payload.new_password)
    admin.token_version += 1  # Revoke all previously issued JWT sessions
    reset_record.used_at = now
    db.query(PasswordResetToken).filter(
        PasswordResetToken.admin_id == admin.id,
        PasswordResetToken.used_at.is_(None),
    ).update({"used_at": now})
    db.commit()

    return MessageResponse(
        message="Password has been reset successfully. Please sign in with your new password."
    )
