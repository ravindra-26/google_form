import re
from datetime import date, datetime
from decimal import Decimal
from typing import Dict, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

PHONE_PATTERN = re.compile(r"^[6-9]\d{9}$")


def normalize_phone(value: str, field_label: str) -> str:
    """Strip spaces/dashes/+91 prefix and validate a 10-digit Indian mobile number (or 10-15 digit E.164)."""
    cleaned = re.sub(r"[\s\-()]", "", value.strip())
    if cleaned.startswith("+91") and len(cleaned) == 13:
        cleaned = cleaned[3:]
    elif cleaned.startswith("91") and len(cleaned) == 12:
        cleaned = cleaned[2:]
    elif cleaned.startswith("0") and len(cleaned) == 11:
        cleaned = cleaned[1:]

    if not re.fullmatch(r"\d{10,15}", cleaned):
        raise ValueError(f"{field_label} must be a valid 10-digit mobile number.")
    if len(cleaned) == 10 and not PHONE_PATTERN.match(cleaned):
        raise ValueError(f"{field_label} must start with digits 6, 7, 8, or 9.")
    return cleaned


class CandidateBase(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    mobile_number: str = Field(..., min_length=10, max_length=15)
    whatsapp_number: str = Field(..., min_length=10, max_length=15)
    email: EmailStr
    current_location: str = Field(..., min_length=2, max_length=150)
    date_of_birth: date

    qualification: str = Field(..., min_length=2, max_length=100)
    specialization: str = Field(..., min_length=2, max_length=150)
    college_name: str = Field(..., min_length=2, max_length=200)
    university_name: str = Field(..., min_length=2, max_length=200)
    passed_out_year: int = Field(..., ge=1990, le=2030)
    percentage: Decimal = Field(..., ge=0, le=100)

    experience_level: Literal["Fresher", "Experienced"]
    total_experience: str = Field(..., min_length=1, max_length=50)
    interested_job_role: str = Field(..., min_length=2, max_length=150)
    preferred_job_location: str = Field(..., min_length=2, max_length=150)
    expected_salary: str = Field(..., min_length=1, max_length=100)
    notice_period: str = Field(..., min_length=1, max_length=50)

    @field_validator(
        "full_name",
        "current_location",
        "qualification",
        "specialization",
        "college_name",
        "university_name",
        "total_experience",
        "interested_job_role",
        "preferred_job_location",
        "expected_salary",
        "notice_period",
        mode="before",
    )
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        if isinstance(value, str):
            trimmed = value.strip()
            if not trimmed:
                raise ValueError("This field cannot be empty.")
            return trimmed
        return value

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, value: str) -> str:
        return normalize_phone(value, "Mobile number")

    @field_validator("whatsapp_number")
    @classmethod
    def validate_whatsapp(cls, value: str) -> str:
        return normalize_phone(value, "WhatsApp number")

    @field_validator("date_of_birth")
    @classmethod
    def validate_dob(cls, value: date) -> date:
        today = date.today()
        age = today.year - value.year - ((today.month, today.day) < (value.month, value.day))
        if age < 18 or age > 70:
            raise ValueError("Candidate age must be between 18 and 70 years.")
        return value

    @model_validator(mode="after")
    def validate_experience_consistency(self) -> "CandidateBase":
        if self.experience_level == "Fresher" and not self.total_experience.strip():
            self.total_experience = "0 Years"
        return self


class CandidateCreate(CandidateBase):
    pass


class CandidateUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    mobile_number: Optional[str] = Field(None, min_length=10, max_length=15)
    whatsapp_number: Optional[str] = Field(None, min_length=10, max_length=15)
    email: Optional[EmailStr] = None
    current_location: Optional[str] = Field(None, min_length=2, max_length=150)
    date_of_birth: Optional[date] = None

    qualification: Optional[str] = Field(None, min_length=2, max_length=100)
    specialization: Optional[str] = Field(None, min_length=2, max_length=150)
    college_name: Optional[str] = Field(None, min_length=2, max_length=200)
    university_name: Optional[str] = Field(None, min_length=2, max_length=200)
    passed_out_year: Optional[int] = Field(None, ge=1990, le=2030)
    percentage: Optional[Decimal] = Field(None, ge=0, le=100)

    experience_level: Optional[Literal["Fresher", "Experienced"]] = None
    total_experience: Optional[str] = Field(None, min_length=1, max_length=50)
    interested_job_role: Optional[str] = Field(None, min_length=2, max_length=150)
    preferred_job_location: Optional[str] = Field(None, min_length=2, max_length=150)
    expected_salary: Optional[str] = Field(None, min_length=1, max_length=100)
    notice_period: Optional[str] = Field(None, min_length=1, max_length=50)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: Optional[str]) -> Optional[str]:
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, value: Optional[str]) -> Optional[str]:
        return normalize_phone(value, "Mobile number") if value is not None else None

    @field_validator("whatsapp_number")
    @classmethod
    def validate_whatsapp(cls, value: Optional[str]) -> Optional[str]:
        return normalize_phone(value, "WhatsApp number") if value is not None else None


class ResumeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    original_filename: str
    content_type: str
    file_size_bytes: int
    uploaded_at: datetime


class CandidateOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name: str
    mobile_number: str
    whatsapp_number: str
    email: str
    current_location: str
    date_of_birth: date
    qualification: str
    specialization: str
    college_name: str
    university_name: str
    passed_out_year: int
    percentage: Decimal
    experience_level: str
    total_experience: str
    interested_job_role: str
    preferred_job_location: str
    expected_salary: str
    notice_period: str
    sheets_synced: bool
    sheets_sync_status: Optional[str]
    created_at: datetime
    updated_at: datetime
    resume: Optional[ResumeOut] = None


class CandidateRegistrationResponse(BaseModel):
    message: str
    candidate: CandidateOut
    sheets_synced: bool
    sheets_message: str


class CandidateListResponse(BaseModel):
    total: int
    page: int
    page_size: int
    items: List[CandidateOut]


class DashboardStats(BaseModel):
    total_candidates: int
    fresher_count: int
    experienced_count: int
    sheets_synced_count: int
    by_qualification: Dict[str, int]
    by_passed_out_year: Dict[str, int]
    by_job_role: Dict[str, int]
