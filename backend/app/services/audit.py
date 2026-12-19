from typing import Optional
from uuid import UUID

from fastapi import Request
from sqlalchemy.orm import Session

from app.models.activity_log import AdminActivityLog
from app.models.admin import AdminUser


def extract_client_ip(request: Optional[Request]) -> Optional[str]:
    if request is None:
        return None
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    return request.client.host[:64] if request.client else None


def record_activity(
    db: Session,
    *,
    action: str,
    details: str,
    actor: Optional[AdminUser] = None,
    actor_username: Optional[str] = None,
    actor_role: Optional[str] = None,
    target_user_id: Optional[UUID] = None,
    target_username: Optional[str] = None,
    request: Optional[Request] = None,
) -> AdminActivityLog:
    """Append an immutable AdminActivityLog record to the current database session."""
    entry = AdminActivityLog(
        actor_id=actor.id if actor else None,
        actor_username=actor.username if actor else (actor_username or "system"),
        actor_role=actor.role if actor else (actor_role or "SYSTEM"),
        action=action,
        target_user_id=target_user_id,
        target_username=target_username,
        details=details[:500],
        ip_address=extract_client_ip(request),
    )
    db.add(entry)
    return entry
