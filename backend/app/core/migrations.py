from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.core.config import get_settings


def run_schema_migrations(engine: Engine) -> None:
    """Apply idempotent schema and role migrations for existing databases without data loss."""
    inspector = inspect(engine)
    is_postgres = engine.dialect.name == "postgresql"

    if inspector.has_table("admins"):
        admin_cols = {col["name"] for col in inspector.get_columns("admins")}
        statements = []
        if "role" not in admin_cols:
            statements.append(
                "ALTER TABLE admins ADD COLUMN role VARCHAR(50) NOT NULL DEFAULT 'STAFF'"
            )
        if "token_version" not in admin_cols:
            statements.append(
                "ALTER TABLE admins ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1"
            )
        if "mfa_enabled" not in admin_cols:
            statements.append(
                "ALTER TABLE admins ADD COLUMN mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE"
            )
        if "active_session_jti" not in admin_cols:
            statements.append(
                "ALTER TABLE admins ADD COLUMN active_session_jti VARCHAR(64)"
            )
        if "last_login_at" not in admin_cols:
            col_type = "TIMESTAMPTZ" if is_postgres else "DATETIME"
            statements.append(f"ALTER TABLE admins ADD COLUMN last_login_at {col_type}")
        if "updated_at" not in admin_cols:
            if is_postgres:
                statements.append(
                    "ALTER TABLE admins ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()"
                )
            else:
                statements.append(
                    "ALTER TABLE admins ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP"
                )
        if statements:
            with engine.begin() as conn:
                for stmt in statements:
                    conn.execute(text(stmt))

    if inspector.has_table("candidates"):
        cand_cols = {col["name"] for col in inspector.get_columns("candidates")}
        cand_statements = []
        if "application_status" not in cand_cols:
            cand_statements.append(
                "ALTER TABLE candidates ADD COLUMN application_status VARCHAR(50) NOT NULL DEFAULT 'New'"
            )
        if "recruiter_notes" not in cand_cols:
            cand_statements.append(
                "ALTER TABLE candidates ADD COLUMN recruiter_notes VARCHAR(1000)"
            )
        if cand_statements:
            with engine.begin() as conn:
                for stmt in cand_statements:
                    conn.execute(text(stmt))

    _migrate_roles_and_seed_security_settings(engine)


def _migrate_roles_and_seed_security_settings(engine: Engine) -> None:
    """Safely migrate legacy 'admin' accounts so only the single trusted Owner becomes OWNER."""
    from app.models.activity_log import AdminActivityLog
    from app.models.admin import AdminUser
    from app.models.security_settings import SecuritySettings

    settings = get_settings()

    with Session(engine) as db:
        if not db.query(SecuritySettings).filter(SecuritySettings.id == 1).first():
            db.add(
                SecuritySettings(
                    id=1,
                    owner_mfa_enabled=False,
                    enforce_owner_single_session=True,
                    session_expire_minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES,
                    password_reset_expire_minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES,
                )
            )
            db.commit()

        existing_admins = db.query(AdminUser).order_by(AdminUser.created_at.asc()).all()
        if not existing_admins:
            return

        has_owner = any(user.role == "OWNER" for user in existing_admins)
        if not has_owner:
            owner_candidate = next(
                (
                    user
                    for user in existing_admins
                    if user.username == settings.OWNER_USERNAME
                    or user.email.lower() == settings.OWNER_EMAIL.lower()
                ),
                None,
            )
            if owner_candidate is None:
                owner_candidate = next(
                    (user for user in existing_admins if user.is_active),
                    existing_admins[0],
                )

            owner_candidate.role = "OWNER"
            db.add(
                AdminActivityLog(
                    actor_id=owner_candidate.id,
                    actor_username=owner_candidate.username,
                    actor_role="OWNER",
                    action="ROLE_MIGRATION",
                    target_user_id=owner_candidate.id,
                    target_username=owner_candidate.username,
                    details="Migrated trusted primary account to OWNER role.",
                )
            )

        for user in existing_admins:
            if user.role == "admin":
                user.role = "MANAGER_ADMIN"
                db.add(
                    AdminActivityLog(
                        actor_id=None,
                        actor_username="system_migration",
                        actor_role="SYSTEM",
                        action="ROLE_MIGRATION",
                        target_user_id=user.id,
                        target_username=user.username,
                        details=f"Migrated legacy admin '{user.username}' to MANAGER_ADMIN (non-Owner).",
                    )
                )

        db.commit()
