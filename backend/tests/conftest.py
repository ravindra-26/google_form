import os
import tempfile
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Configure isolated test environment before importing app modules
TEST_DB_FILE = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
TEST_DB_FILE.close()
TEST_UPLOAD_DIR = tempfile.mkdtemp(prefix="pharmatalent_test_uploads_")

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_FILE.name}"
os.environ["UPLOAD_DIR"] = TEST_UPLOAD_DIR
os.environ["JWT_SECRET_KEY"] = "test-jwt-secret-key-for-automated-testing-only"
os.environ["ADMIN_USERNAME"] = "admin"
os.environ["ADMIN_EMAIL"] = "admin@pharmatalent.com"
os.environ["ADMIN_PASSWORD"] = "TestAdmin@123"
os.environ["OWNER_USERNAME"] = "admin"
os.environ["OWNER_EMAIL"] = "admin@pharmatalent.com"
os.environ["GOOGLE_SHEETS_ENABLED"] = "false"
os.environ["ENVIRONMENT"] = "development"
os.environ["SMTP_ENABLED"] = "false"

from app.core.config import get_settings  # noqa: E402

get_settings.cache_clear()

from app.core.database import Base, get_db  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.main import app  # noqa: E402
from app.models.admin import AdminUser  # noqa: E402

test_engine = create_engine(
    f"sqlite:///{TEST_DB_FILE.name}",
    connect_args={"check_same_thread": False},
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True)
def setup_database():
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    try:
        db.add(
            AdminUser(
                username="admin",
                email="admin@pharmatalent.com",
                hashed_password=hash_password("TestAdmin@123"),
                full_name="Test Owner",
                role="OWNER",
                is_active=True,
                token_version=1,
            )
        )
        db.commit()
    finally:
        db.close()
    yield


@pytest.fixture()
def db_session():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def admin_headers(client):
    resp = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "TestAdmin@123"},
    )
    assert resp.status_code == 200
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def sample_pdf_bytes():
    return b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF\n"


@pytest.fixture()
def mock_sheets_success():
    with patch(
        "app.api.routes.candidates.google_sheets_service.sync_candidate",
        return_value=(True, "Candidate successfully synced to Google Sheets."),
    ) as mock_fn:
        yield mock_fn
