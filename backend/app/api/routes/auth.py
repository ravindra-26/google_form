import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    generate_otp_code,
    generate_reset_token,
    hash_password,
    hash_reset_token,
    mask_email,
    needs_password_rehash,
    verify_password,
)
from app.models.admin import VALID_ROLES, AdminUser
from app.models.mfa_challenge import MfaChallenge
from app.models.password_reset import PasswordResetToken
from app.models.security_settings import SecuritySettings
from app.schemas.auth import (
    AdminProfile,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    MessageResponse,
    MfaVerifyRequest,
    ResetPasswordRequest,
    TokenResponse,
)
from app.services.audit import record_activity
from app.services.email import send_mfa_otp_email, send_password_reset_email

router = APIRouter(tags=["Authentication"])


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


def _issue_session_token(
    db: Session,
    admin: AdminUser,
    sec_settings: SecuritySettings,
) -> str:
    now = datetime.now(timezone.utc)
    jti = uuid.uuid4().hex
    admin.active_session_jti = jti
    admin.last_login_at = now

    return create_access_token(
        subject=str(admin.id),
        extra_claims={
            "username": admin.username,
            "role": admin.role,
            "tv": admin.token_version,
            "jti": jti,
        },
        expires_delta=timedelta(minutes=sec_settings.session_expire_minutes),
    )


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Authenticate user by username or email, enforcing active status, role, and optional Owner MFA."""
    identifier = payload.username.strip()
    admin = (
        db.query(AdminUser)
        .filter(or_(AdminUser.username == identifier, AdminUser.email == identifier.lower()))
        .first()
    )
    if not admin or not verify_password(payload.password, admin.hashed_password):
        record_activity(
            db,
            action="LOGIN_FAILED",
            details=f"Failed login attempt for identifier '{identifier}'.",
            actor_username=identifier,
            actor_role="UNKNOWN",
            request=request,
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )

    if not admin.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated. Please contact the Owner.",
        )

    if admin.role not in VALID_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator role privileges are required.",
        )

    # Upgrade legacy bcrypt hashes to Argon2id seamlessly upon successful login
    if needs_password_rehash(admin.hashed_password):
        admin.hashed_password = hash_password(payload.password)

    sec_settings = _get_or_create_security_settings(db)
    settings = get_settings()

    if admin.role == "OWNER" and (admin.mfa_enabled or sec_settings.owner_mfa_enabled):
        now = datetime.now(timezone.utc)
        db.query(MfaChallenge).filter(
            MfaChallenge.admin_id == admin.id,
            MfaChallenge.used_at.is_(None),
        ).update({"used_at": now})

        raw_challenge = generate_reset_token()
        otp_code = generate_otp_code()
        challenge = MfaChallenge(
            admin_id=admin.id,
            challenge_token_hash=hash_reset_token(raw_challenge),
            otp_hash=hash_reset_token(otp_code),
            expires_at=now + timedelta(minutes=settings.MFA_CODE_EXPIRE_MINUTES),
        )
        db.add(challenge)
        record_activity(
            db,
            actor=admin,
            action="OWNER_MFA_CHALLENGE",
            details="Issued Email MFA verification code for Owner login.",
            target_user_id=admin.id,
            target_username=admin.username,
            request=request,
        )
        db.commit()

        send_mfa_otp_email(
            admin.email,
            admin.username,
            otp_code,
            settings.MFA_CODE_EXPIRE_MINUTES,
        )

        return TokenResponse(
            mfa_required=True,
            mfa_challenge_token=raw_challenge,
            email_hint=mask_email(admin.email),
            message="A 6-digit verification code has been sent to your registered Owner email.",
            dev_mfa_code=(
                otp_code
                if settings.ENVIRONMENT.lower() == "development" and not settings.SMTP_ENABLED
                else None
            ),
        )

    token = _issue_session_token(db, admin, sec_settings)
    record_activity(
        db,
        actor=admin,
        action="LOGIN_SUCCESS",
        details=f"Signed in with role {admin.role}.",
        target_user_id=admin.id,
        target_username=admin.username,
        request=request,
    )
    db.commit()
    db.refresh(admin)

    return TokenResponse(
        mfa_required=False,
        access_token=token,
        admin=AdminProfile.model_validate(admin),
    )


@router.post("/verify-mfa", response_model=TokenResponse)
def verify_owner_mfa(
    payload: MfaVerifyRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Verify Owner Email OTP challenge and issue an authenticated JWT session."""
    now = datetime.now(timezone.utc)
    challenge = (
        db.query(MfaChallenge)
        .filter(MfaChallenge.challenge_token_hash == hash_reset_token(payload.challenge_token))
        .first()
    )

    if not challenge or challenge.used_at is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or already used MFA challenge. Please sign in again.",
        )

    expires_at = challenge.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification code has expired. Please sign in again.",
        )

    if challenge.attempts >= 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Too many invalid verification attempts. Please sign in again.",
        )

    if hash_reset_token(payload.otp_code) != challenge.otp_hash:
        challenge.attempts += 1
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect 6-digit verification code.",
        )

    admin = db.query(AdminUser).filter(AdminUser.id == challenge.admin_id).first()
    if not admin or not admin.is_active or admin.role != "OWNER":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Owner account is unavailable.",
        )

    challenge.used_at = now
    sec_settings = _get_or_create_security_settings(db)
    token = _issue_session_token(db, admin, sec_settings)
    record_activity(
        db,
        actor=admin,
        action="OWNER_MFA_LOGIN",
        details="Owner completed Email MFA verification and signed in.",
        target_user_id=admin.id,
        target_username=admin.username,
        request=request,
    )
    db.commit()
    db.refresh(admin)

    return TokenResponse(
        mfa_required=False,
        access_token=token,
        admin=AdminProfile.model_validate(admin),
    )


@router.post("/logout", response_model=MessageResponse)
def logout(
    request: Request,
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Terminate the current active session."""
    current_admin.active_session_jti = None
    record_activity(
        db,
        actor=current_admin,
        action="LOGOUT",
        details="Signed out of admin session.",
        target_user_id=current_admin.id,
        target_username=current_admin.username,
        request=request,
    )
    db.commit()
    return MessageResponse(message="Logged out successfully.")


@router.get("/me", response_model=AdminProfile)
def get_me(current_admin: AdminUser = Depends(get_current_admin)) -> AdminProfile:
    """Return the currently authenticated user's profile and role."""
    return AdminProfile.model_validate(current_admin)


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> ForgotPasswordResponse:
    """Generate a single-use expiring reset token and email the reset link."""
    settings = get_settings()
    sec_settings = _get_or_create_security_settings(db)
    admin = (
        db.query(AdminUser)
        .filter(AdminUser.email == str(payload.email).lower())
        .first()
    )

    dev_reset_url = None
    if admin and admin.is_active:
        now = datetime.now(timezone.utc)
        db.query(PasswordResetToken).filter(
            PasswordResetToken.admin_id == admin.id,
            PasswordResetToken.used_at.is_(None),
        ).update({"used_at": now})

        raw_token = generate_reset_token()
        reset_record = PasswordResetToken(
            admin_id=admin.id,
            token_hash=hash_reset_token(raw_token),
            expires_at=now + timedelta(minutes=sec_settings.password_reset_expire_minutes),
        )
        db.add(reset_record)
        record_activity(
            db,
            actor=admin,
            action="PASSWORD_RESET_REQUESTED",
            details="Requested password reset link via email.",
            target_user_id=admin.id,
            target_username=admin.username,
            request=request,
        )
        db.commit()

        reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/admin/reset-password?token={raw_token}"
        send_password_reset_email(admin.email, admin.username, reset_url)

        if settings.ENVIRONMENT.lower() == "development" and not settings.SMTP_ENABLED:
            dev_reset_url = reset_url

    return ForgotPasswordResponse(
        message="If an active account exists for that email, a password reset link has been sent.",
        dev_reset_url=dev_reset_url,
    )


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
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
    admin.token_version += 1
    admin.active_session_jti = None
    reset_record.used_at = now
    db.query(PasswordResetToken).filter(
        PasswordResetToken.admin_id == admin.id,
        PasswordResetToken.used_at.is_(None),
    ).update({"used_at": now})

    record_activity(
        db,
        actor=admin,
        action="PASSWORD_RESET",
        details="Completed password reset via single-use token; prior sessions revoked.",
        target_user_id=admin.id,
        target_username=admin.username,
        request=request,
    )
    db.commit()

    return MessageResponse(
        message="Password has been reset successfully. Please sign in with your new password."
    )
