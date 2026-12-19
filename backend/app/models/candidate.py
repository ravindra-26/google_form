import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import List, Optional

from sqlalchemy import Boolean, Date, DateTime, Integer, Numeric, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Candidate(Base):
    """Candidate registration record for pharmaceutical consultancy recruitment."""

    __tablename__ = "candidates"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)

    # Personal Information
    full_name: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    mobile_number: Mapped[str] = mapped_column(String(15), unique=True, nullable=False, index=True)
    whatsapp_number: Mapped[str] = mapped_column(String(15), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    current_location: Mapped[str] = mapped_column(String(150), nullable=False)
    date_of_birth: Mapped[date] = mapped_column(Date, nullable=False)

    # Educational Information
    qualification: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    specialization: Mapped[str] = mapped_column(String(150), nullable=False)
    college_name: Mapped[str] = mapped_column(String(200), nullable=False)
    university_name: Mapped[str] = mapped_column(String(200), nullable=False)
    passed_out_year: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    percentage: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)

    # Job Information
    experience_level: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    total_experience: Mapped[str] = mapped_column(String(50), nullable=False)
    interested_job_role: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    preferred_job_location: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    expected_salary: Mapped[str] = mapped_column(String(100), nullable=False)
    notice_period: Mapped[str] = mapped_column(String(50), nullable=False)

    # Google Sheets Synchronization Tracking
    sheets_synced: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    sheets_sync_status: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    # Recruitment Application Status & Notes
    application_status: Mapped[str] = mapped_column(
        String(50), nullable=False, default="New", index=True
    )
    recruiter_notes: Mapped[Optional[str]] = mapped_column(String(1000), nullable=True)

    # Audit Timestamps
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    resume: Mapped[Optional["ResumeRecord"]] = relationship(
        "ResumeRecord",
        back_populates="candidate",
        uselist=False,
        cascade="all, delete-orphan",
    )
    previous_employments: Mapped[List["EmploymentDetail"]] = relationship(
        "EmploymentDetail",
        back_populates="candidate",
        cascade="all, delete-orphan",
        order_by="EmploymentDetail.date_of_joining.desc()",
    )
