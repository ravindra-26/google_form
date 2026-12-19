import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

from app.api.routes import admin, admin_accounts, auth, candidates
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine, get_db
from app.core.migrations import run_schema_migrations
from app.core.security import hash_password
from app.models.admin import AdminUser

# Ensure all models are imported before create_all
from app import models  # noqa: F401


def seed_default_admin() -> None:
    """Create the initial OWNER account from environment settings ONLY when admins table is empty."""
    settings = get_settings()
    db = SessionLocal()
    try:
        has_admin = db.query(AdminUser).first()
        if not has_admin:
            owner_username = settings.OWNER_USERNAME or settings.ADMIN_USERNAME
            owner_email = (settings.OWNER_EMAIL or settings.ADMIN_EMAIL).lower()
            admin_user = AdminUser(
                username=owner_username,
                email=owner_email,
                hashed_password=hash_password(settings.ADMIN_PASSWORD),
                full_name=settings.ADMIN_FULL_NAME,
                role="OWNER",
                is_active=True,
                token_version=1,
            )
            db.add(admin_user)
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    settings.upload_path.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    run_schema_migrations(engine)
    seed_default_admin()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        description="Pharmaceutical Job Consultancy Candidate Registration & Admin Portal API",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(auth.router, prefix="/api/auth")
    app.include_router(auth.router, prefix="/auth", include_in_schema=False)
    app.include_router(candidates.router)
    app.include_router(admin.router)
    app.include_router(admin_accounts.router, prefix="/api/admin")
    app.include_router(admin_accounts.router, prefix="/admin", include_in_schema=False)

    @app.exception_handler(SQLAlchemyError)
    async def sqlalchemy_exception_handler(_: Request, exc: SQLAlchemyError):
        logger.exception("Database error occurred: %s", exc)
        return JSONResponse(
            status_code=500,
            content={"detail": "Database error occurred. Please check PostgreSQL connection and schema."},
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_: Request, exc: Exception):
        logger.exception("Unhandled server error: %s", exc)
        return JSONResponse(
            status_code=500,
            content={"detail": f"Internal server error: {str(exc)}"},
        )

    @app.get("/api/health", tags=["Health"])
    def health_check(db: Session = Depends(get_db)):
        db.execute(text("SELECT 1"))
        return {
            "status": "healthy",
            "app": settings.APP_NAME,
            "consultancy": settings.CONSULTANCY_NAME,
            "google_sheets_enabled": settings.GOOGLE_SHEETS_ENABLED,
        }

    return app


app = create_app()
