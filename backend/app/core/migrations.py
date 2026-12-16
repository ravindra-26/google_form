from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine


def run_schema_migrations(engine: Engine) -> None:
    """Apply idempotent schema migrations for existing databases."""
    inspector = inspect(engine)
    if not inspector.has_table("admins"):
        return

    existing_columns = {col["name"] for col in inspector.get_columns("admins")}
    is_postgres = engine.dialect.name == "postgresql"

    statements = []
    if "role" not in existing_columns:
        statements.append("ALTER TABLE admins ADD COLUMN role VARCHAR(50) NOT NULL DEFAULT 'admin'")
    if "token_version" not in existing_columns:
        statements.append("ALTER TABLE admins ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1")
    if "updated_at" not in existing_columns:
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
