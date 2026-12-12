import json
import logging
from pathlib import Path
from typing import Tuple

import gspread
from google.oauth2.service_account import Credentials

from app.core.config import get_settings
from app.models.candidate import Candidate

logger = logging.getLogger(__name__)

SCOPES = [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/drive",
]

SHEET_HEADERS = [
    "Candidate ID",
    "Full Name",
    "Mobile Number",
    "Email",
    "Qualification",
    "Passed Out Year",
    "Experience",
    "Job Role",
    "Location",
    "Registered At",
]


class GoogleSheetsService:
    """Synchronize registered candidates to Google Sheets with duplicate prevention."""

    def _get_client(self) -> gspread.Client:
        settings = get_settings()

        if settings.GOOGLE_SERVICE_ACCOUNT_JSON.strip():
            info = json.loads(settings.GOOGLE_SERVICE_ACCOUNT_JSON)
            creds = Credentials.from_service_account_info(info, scopes=SCOPES)
            return gspread.authorize(creds)

        if settings.GOOGLE_SERVICE_ACCOUNT_FILE.strip():
            cred_path = Path(settings.GOOGLE_SERVICE_ACCOUNT_FILE)
            if not cred_path.is_absolute():
                base_dir = Path(__file__).resolve().parent.parent.parent
                cred_path = base_dir / cred_path
            if not cred_path.exists():
                raise FileNotFoundError(
                    f"Google service account file not found at: {cred_path}"
                )
            creds = Credentials.from_service_account_file(str(cred_path), scopes=SCOPES)
            return gspread.authorize(creds)

        raise ValueError("Google Service Account credentials are not configured.")

    def _ensure_headers(self, worksheet: gspread.Worksheet) -> None:
        first_row = worksheet.row_values(1)
        if not first_row:
            worksheet.append_row(SHEET_HEADERS, value_input_option="USER_ENTERED")

    def sync_candidate(self, candidate: Candidate) -> Tuple[bool, str]:
        """Append a candidate to Google Sheets if not already present.

        Returns (synced: bool, status_message: str).
        """
        settings = get_settings()
        if not settings.GOOGLE_SHEETS_ENABLED:
            return False, "Google Sheets sync is disabled in configuration."

        if not settings.GOOGLE_SPREADSHEET_ID.strip():
            return False, "Google Spreadsheet ID is not configured."

        try:
            client = self._get_client()
            spreadsheet = client.open_by_key(settings.GOOGLE_SPREADSHEET_ID.strip())

            try:
                worksheet = spreadsheet.worksheet(settings.GOOGLE_WORKSHEET_NAME)
            except gspread.WorksheetNotFound:
                worksheet = spreadsheet.add_worksheet(
                    title=settings.GOOGLE_WORKSHEET_NAME,
                    rows=1000,
                    cols=len(SHEET_HEADERS),
                )

            self._ensure_headers(worksheet)

            # Prevent duplicates by checking existing Mobile Number (col 3) & Email (col 4)
            existing_mobiles = {m.strip() for m in worksheet.col_values(3)[1:] if m}
            existing_emails = {e.strip().lower() for e in worksheet.col_values(4)[1:] if e}

            if (
                candidate.mobile_number.strip() in existing_mobiles
                or candidate.email.strip().lower() in existing_emails
            ):
                return True, "Candidate already synced to Google Sheets (duplicate prevented)."

            experience_summary = (
                "Fresher"
                if candidate.experience_level == "Fresher"
                else f"{candidate.experience_level} ({candidate.total_experience})"
            )

            row = [
                str(candidate.id),
                candidate.full_name,
                candidate.mobile_number,
                candidate.email,
                candidate.qualification,
                str(candidate.passed_out_year),
                experience_summary,
                candidate.interested_job_role,
                candidate.preferred_job_location,
                candidate.created_at.strftime("%Y-%m-%d %H:%M:%S UTC"),
            ]
            worksheet.append_row(row, value_input_option="USER_ENTERED")
            return True, "Candidate successfully synced to Google Sheets."

        except Exception as exc:
            logger.exception("Google Sheets sync failed for candidate %s", candidate.id)
            return False, f"Google Sheets sync failed: {str(exc)}"


google_sheets_service = GoogleSheetsService()
