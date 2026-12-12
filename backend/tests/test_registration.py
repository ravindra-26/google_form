from unittest.mock import MagicMock, patch

from tests.helpers import valid_candidate_payload


def test_health_endpoint(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "healthy"


def test_register_candidate_success(client, sample_pdf_bytes, mock_sheets_success):
    payload = valid_candidate_payload()
    resp = client.post(
        "/api/candidates/register",
        data=payload,
        files={"resume": ("aarav_resume.pdf", sample_pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 201, resp.text
    body = resp.json()
    assert body["sheets_synced"] is True
    assert body["candidate"]["full_name"] == "Aarav Sharma"
    assert body["candidate"]["mobile_number"] == "9876543210"
    assert body["candidate"]["resume"]["original_filename"] == "aarav_resume.pdf"
    mock_sheets_success.assert_called_once()


def test_register_duplicate_mobile_rejected(client, sample_pdf_bytes, mock_sheets_success):
    payload = valid_candidate_payload()
    first = client.post(
        "/api/candidates/register",
        data=payload,
        files={"resume": ("resume1.pdf", sample_pdf_bytes, "application/pdf")},
    )
    assert first.status_code == 201

    second = client.post(
        "/api/candidates/register",
        data=valid_candidate_payload(email="different@example.com"),
        files={"resume": ("resume2.pdf", sample_pdf_bytes, "application/pdf")},
    )
    assert second.status_code == 409
    assert "mobile number" in second.json()["detail"].lower()


def test_register_invalid_mobile_rejected(client, sample_pdf_bytes):
    payload = valid_candidate_payload(mobile_number="12345")
    resp = client.post(
        "/api/candidates/register",
        data=payload,
        files={"resume": ("resume.pdf", sample_pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 422


def test_register_non_pdf_rejected(client):
    payload = valid_candidate_payload()
    resp = client.post(
        "/api/candidates/register",
        data=payload,
        files={"resume": ("resume.txt", b"not a pdf", "text/plain")},
    )
    assert resp.status_code == 400
    assert "pdf" in resp.json()["detail"].lower()


def test_register_fake_pdf_magic_bytes_rejected(client):
    payload = valid_candidate_payload()
    resp = client.post(
        "/api/candidates/register",
        data=payload,
        files={"resume": ("fake.pdf", b"NOT_A_REAL_PDF_HEADER", "application/pdf")},
    )
    assert resp.status_code == 400


def test_register_oversized_pdf_rejected(client):
    payload = valid_candidate_payload()
    oversized = b"%PDF-1.4\n" + (b"0" * (5 * 1024 * 1024 + 100))
    resp = client.post(
        "/api/candidates/register",
        data=payload,
        files={"resume": ("big.pdf", oversized, "application/pdf")},
    )
    assert resp.status_code == 400
    assert "5 mb" in resp.json()["detail"].lower()


def test_google_sheets_duplicate_prevention():
    from datetime import date, datetime, timezone
    from decimal import Decimal
    import uuid
    from app.models.candidate import Candidate
    from app.services.google_sheets import GoogleSheetsService

    service = GoogleSheetsService()
    mock_ws = MagicMock()
    mock_ws.row_values.return_value = ["Candidate ID", "Full Name"]
    mock_ws.col_values.side_effect = [
        ["Mobile Number", "9876543210"],  # col 3
        ["Email", "aarav@example.com"],  # col 4
    ]
    mock_sheet = MagicMock()
    mock_sheet.worksheet.return_value = mock_ws
    mock_client = MagicMock()
    mock_client.open_by_key.return_value = mock_sheet

    candidate = Candidate(
        id=uuid.uuid4(),
        full_name="Aarav Sharma",
        mobile_number="9876543210",
        whatsapp_number="9876543210",
        email="aarav@example.com",
        current_location="Hyderabad",
        date_of_birth=date(2001, 5, 14),
        qualification="B.Pharm",
        specialization="Pharmaceutics",
        college_name="College",
        university_name="Univ",
        passed_out_year=2024,
        percentage=Decimal("80.00"),
        experience_level="Fresher",
        total_experience="0 Years",
        interested_job_role="QC",
        preferred_job_location="Hyderabad",
        expected_salary="3.5 LPA",
        notice_period="Immediate",
        created_at=datetime.now(timezone.utc),
    )

    with patch.object(service, "_get_client", return_value=mock_client), patch(
        "app.services.google_sheets.get_settings"
    ) as mock_settings:
        mock_settings.return_value.GOOGLE_SHEETS_ENABLED = True
        mock_settings.return_value.GOOGLE_SPREADSHEET_ID = "sheet-123"
        mock_settings.return_value.GOOGLE_WORKSHEET_NAME = "Candidates"

        synced, msg = service.sync_candidate(candidate)
        assert synced is True
        assert "duplicate prevented" in msg.lower()
        mock_ws.append_row.assert_not_called()
