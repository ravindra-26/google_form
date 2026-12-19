import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class SecuritySettings(Base):
    """Application-wide security settings managed exclusively by the Owner."""

    __tablename__ = "security_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    owner_mfa_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    enforce_owner_single_session: Mapped[bool] = mapped_column(
        Boolean, default=True, nullable=False
    )
    session_expire_minutes: Mapped[int] = mapped_column(Integer, default=480, nullable=False)
    password_reset_expire_minutes: Mapped[int] = mapped_column(
        Integer, default=30, nullable=False
    )
    updated_by_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("admins.id", ondelete="SET NULL"),
        nullable=True,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
