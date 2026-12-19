import re
from datetime import datetime
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

USERNAME_PATTERN = re.compile(r"^[A-Za-z0-9_.-]{3,100}$")
ASSIGNABLE_ROLES = ("MANAGER_ADMIN", "STAFF")


def validate_username_value(value: str) -> str:
    cleaned = value.strip()
    if not USERNAME_PATTERN.match(cleaned):
        raise ValueError(
            "Username must be 3-100 characters and contain only letters, numbers, '.', '_', or '-'."
        )
    return cleaned


def validate_password_strength(value: str) -> str:
    if len(value) < 8 or len(value) > 128:
        raise ValueError("Password must be between 8 and 128 characters.")
    if not re.search(r"[A-Za-z]", value) or not re.search(r"\d", value):
        raise ValueError("Password must include at least one letter and one number.")
    return value


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=100)
    password: str = Field(..., min_length=4, max_length=128)


class AdminProfile(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    username: str
    email: str
    full_name: str
    role: str
    is_active: bool
    mfa_enabled: bool = False
    last_login_at: Optional[datetime] = None
    created_at: datetime
    updated_at: Optional[datetime] = None


class TokenResponse(BaseModel):
    mfa_required: bool = False
    access_token: Optional[str] = None
    token_type: str = "bearer"
    admin: Optional[AdminProfile] = None
    mfa_challenge_token: Optional[str] = None
    email_hint: Optional[str] = None
    message: Optional[str] = None
    dev_mfa_code: Optional[str] = None


class MfaVerifyRequest(BaseModel):
    challenge_token: str = Field(..., min_length=16, max_length=256)
    otp_code: str = Field(..., min_length=6, max_length=6)

    @field_validator("otp_code", mode="before")
    @classmethod
    def check_otp(cls, value: str) -> str:
        cleaned = value.strip() if isinstance(value, str) else ""
        if not re.fullmatch(r"\d{6}", cleaned):
            raise ValueError("Verification code must be a 6-digit number.")
        return cleaned


class AdminProfileUpdate(BaseModel):
    username: str = Field(..., min_length=3, max_length=100)
    email: EmailStr
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)

    @field_validator("username")
    @classmethod
    def check_username(cls, value: str) -> str:
        return validate_username_value(value)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("full_name", mode="before")
    @classmethod
    def strip_full_name(cls, value: Optional[str]) -> Optional[str]:
        if isinstance(value, str):
            trimmed = value.strip()
            return trimmed or None
        return value


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_new_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def check_new_password(cls, value: str) -> str:
        return validate_password_strength(value)

    @model_validator(mode="after")
    def check_passwords_match(self) -> "ChangePasswordRequest":
        if self.new_password != self.confirm_new_password:
            raise ValueError("New password and confirm password do not match.")
        if self.current_password == self.new_password:
            raise ValueError("New password must be different from your current password.")
        return self


class ChangePasswordResponse(BaseModel):
    message: str
    access_token: str
    token_type: str = "bearer"


class ForgotPasswordRequest(BaseModel):
    email: EmailStr

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower() if isinstance(value, str) else value


class ForgotPasswordResponse(BaseModel):
    message: str
    dev_reset_url: Optional[str] = None


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=16, max_length=256)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_new_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def check_new_password(cls, value: str) -> str:
        return validate_password_strength(value)

    @model_validator(mode="after")
    def check_passwords_match(self) -> "ResetPasswordRequest":
        if self.new_password != self.confirm_new_password:
            raise ValueError("New password and confirm password do not match.")
        return self


class AdminCreateRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    full_name: str = Field(default="Staff Member", min_length=2, max_length=150)
    role: Literal["MANAGER_ADMIN", "STAFF"] = "STAFF"

    @field_validator("username")
    @classmethod
    def check_username(cls, value: str) -> str:
        return validate_username_value(value)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("password")
    @classmethod
    def check_password(cls, value: str) -> str:
        return validate_password_strength(value)

    @field_validator("full_name", mode="before")
    @classmethod
    def strip_full_name(cls, value: str) -> str:
        if isinstance(value, str) and value.strip():
            return value.strip()
        return "Staff Member"


class AdminUserUpdateRequest(BaseModel):
    username: Optional[str] = Field(None, min_length=3, max_length=100)
    email: Optional[EmailStr] = None
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    role: Optional[Literal["MANAGER_ADMIN", "STAFF"]] = None
    is_active: Optional[bool] = None

    @field_validator("username")
    @classmethod
    def check_username(cls, value: Optional[str]) -> Optional[str]:
        return validate_username_value(value) if value is not None else None

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: Optional[str]) -> Optional[str]:
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("full_name", mode="before")
    @classmethod
    def strip_full_name(cls, value: Optional[str]) -> Optional[str]:
        if isinstance(value, str):
            trimmed = value.strip()
            if not trimmed:
                raise ValueError("Full name cannot be empty.")
            return trimmed
        return value


class SecuritySettingsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    owner_mfa_enabled: bool
    enforce_owner_single_session: bool
    session_expire_minutes: int
    password_reset_expire_minutes: int
    updated_at: datetime


class SecuritySettingsUpdate(BaseModel):
    owner_mfa_enabled: Optional[bool] = None
    enforce_owner_single_session: Optional[bool] = None
    session_expire_minutes: Optional[int] = Field(None, ge=15, le=1440)
    password_reset_expire_minutes: Optional[int] = Field(None, ge=5, le=120)


class ActivityLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    actor_id: Optional[UUID]
    actor_username: str
    actor_role: str
    action: str
    target_user_id: Optional[UUID]
    target_username: Optional[str]
    details: str
    ip_address: Optional[str]
    created_at: datetime


class ActivityLogListResponse(BaseModel):
    total: int
    items: List[ActivityLogOut]


class MessageResponse(BaseModel):
    message: str
