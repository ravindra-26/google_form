import uuid
from datetime import date, datetime, timezone

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class EmploymentDetail(Base):
    """Previous employment record associated with an experienced candidate."""

    __tablename__ = "previous_employments"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("candidates.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    company_name: Mapped[str] = mapped_column(String(200), nullable=False)
    company_location: Mapped[str] = mapped_column(String(150), nullable=False)
    designation: Mapped[str] = mapped_column(String(150), nullable=False)
    date_of_joining: Mapped[date] = mapped_column(Date, nullable=False)
    relieving_date: Mapped[date] = mapped_column(Date, nullable=False)
    total_years_experience: Mapped[str] = mapped_column(String(50), nullable=False)
    last_drawn_ctc: Mapped[str] = mapped_column(String(100), nullable=False)
    expected_ctc: Mapped[str] = mapped_column(String(100), nullable=False)
    notice_period: Mapped[str] = mapped_column(String(50), nullable=False)
    reason_for_leaving: Mapped[str] = mapped_column(String(500), nullable=False)
    hr_name: Mapped[str] = mapped_column(String(150), nullable=False)
    hr_contact_number: Mapped[str] = mapped_column(String(15), nullable=False)

    relieving_letter_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    experience_letter_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    last_3_months_payslips_available: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    candidate: Mapped["Candidate"] = relationship(
        "Candidate",
        back_populates="previous_employments",
    )
