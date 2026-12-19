import re
from datetime import date, datetime
from decimal import Decimal
from typing import Any, Dict, List, Literal, Optional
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


def parse_yes_no_bool(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        norm = value.strip().lower()
        if norm in {"yes", "true", "1", "y"}:
            return True
        if norm in {"no", "false", "0", "n"}:
            return False
    raise ValueError("Value must be Yes or No.")


class EmploymentDetailInput(BaseModel):
    company_name: str = Field(..., min_length=2, max_length=200)
    company_location: str = Field(..., min_length=2, max_length=150)
    designation: str = Field(..., min_length=2, max_length=150)
    date_of_joining: date
    relieving_date: date
    total_years_experience: str = Field(..., min_length=1, max_length=50)
    last_drawn_ctc: str = Field(..., min_length=1, max_length=100)
    expected_ctc: str = Field(..., min_length=1, max_length=100)
    notice_period: str = Field(..., min_length=1, max_length=50)
    reason_for_leaving: str = Field(..., min_length=2, max_length=500)
    hr_name: str = Field(..., min_length=2, max_length=150)
    hr_contact_number: str = Field(..., min_length=10, max_length=15)
    relieving_letter_available: bool
    experience_letter_available: bool
    last_3_months_payslips_available: bool

    @field_validator(
        "company_name",
        "company_location",
        "designation",
        "total_years_experience",
        "last_drawn_ctc",
        "expected_ctc",
        "notice_period",
        "reason_for_leaving",
        "hr_name",
        mode="before",
    )
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        if isinstance(value, str):
            trimmed = value.strip()
            if not trimmed:
                raise ValueError("This employment field cannot be empty.")
            return trimmed
        return value

    @field_validator("hr_contact_number")
    @classmethod
    def validate_hr_contact(cls, value: str) -> str:
        return normalize_phone(value, "HR contact number")

    @field_validator(
        "relieving_letter_available",
        "experience_letter_available",
        "last_3_months_payslips_available",
        mode="before",
    )
    @classmethod
    def validate_yes_no(cls, value: Any) -> bool:
        return parse_yes_no_bool(value)

    @model_validator(mode="after")
    def validate_employment_dates(self) -> "EmploymentDetailInput":
        today = date.today()
        if self.date_of_joining > today:
            raise ValueError(
                f"Date of joining for {self.company_name} cannot be in the future."
            )
        if self.relieving_date < self.date_of_joining:
            raise ValueError(
                f"Relieving date for {self.company_name} must be on or after the date of joining."
            )
        return self


class EmploymentDetailOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    candidate_id: UUID
    company_name: str
    company_location: str
    designation: str
    date_of_joining: date
    relieving_date: date
    total_years_experience: str
    last_drawn_ctc: str
    expected_ctc: str
    notice_period: str
    reason_for_leaving: str
    hr_name: str
    hr_contact_number: str
    relieving_letter_available: bool
    experience_letter_available: bool
    last_3_months_payslips_available: bool
    created_at: datetime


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
    previous_employments: List[EmploymentDetailInput] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_previous_employments(self) -> "CandidateCreate":
        if self.experience_level == "Fresher":
            self.previous_employments = []
        elif len(self.previous_employments) == 0:
            raise ValueError(
                "Please add at least one previous employment record for experienced candidates."
            )
        return self


APPLICATION_STATUS_VALUES = Literal[
    "New",
    "Screening",
    "Shortlisted",
    "Interview Scheduled",
    "Selected",
    "Rejected",
    "On Hold",
]


class CandidateStatusUpdate(BaseModel):
    application_status: APPLICATION_STATUS_VALUES
    recruiter_notes: Optional[str] = Field(None, max_length=1000)

    @field_validator("recruiter_notes", mode="before")
    @classmethod
    def strip_notes(cls, value: Optional[str]) -> Optional[str]:
        return value.strip() if isinstance(value, str) else value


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
    application_status: Optional[APPLICATION_STATUS_VALUES] = None
    recruiter_notes: Optional[str] = Field(None, max_length=1000)
    previous_employments: Optional[List[EmploymentDetailInput]] = None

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
    application_status: str = "New"
    recruiter_notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    resume: Optional[ResumeOut] = None
    previous_employments: List[EmploymentDetailOut] = Field(default_factory=list)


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
