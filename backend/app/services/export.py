import csv
import io
from typing import Iterable

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

from app.models.candidate import Candidate

EXPORT_HEADERS = [
    "Candidate ID",
    "Full Name",
    "Mobile Number",
    "WhatsApp Number",
    "Email",
    "Current Location",
    "Date of Birth",
    "Qualification",
    "Specialization",
    "College Name",
    "University Name",
    "Passed Out Year",
    "Percentage",
    "Experience Level",
    "Total Experience",
    "Interested Job Role",
    "Preferred Job Location",
    "Expected Salary",
    "Notice Period",
    "Resume Filename",
    "Google Sheets Synced",
    "Registered At",
]


def _candidate_to_row(candidate: Candidate) -> list[str]:
    return [
        str(candidate.id),
        candidate.full_name,
        candidate.mobile_number,
        candidate.whatsapp_number,
        candidate.email,
        candidate.current_location,
        candidate.date_of_birth.isoformat(),
        candidate.qualification,
        candidate.specialization,
        candidate.college_name,
        candidate.university_name,
        str(candidate.passed_out_year),
        str(candidate.percentage),
        candidate.experience_level,
        candidate.total_experience,
        candidate.interested_job_role,
        candidate.preferred_job_location,
        candidate.expected_salary,
        candidate.notice_period,
        candidate.resume.original_filename if candidate.resume else "Not Uploaded",
        "Yes" if candidate.sheets_synced else "No",
        candidate.created_at.strftime("%Y-%m-%d %H:%M:%S"),
    ]


def generate_csv_bytes(candidates: Iterable[Candidate]) -> bytes:
    """Generate UTF-8 BOM CSV bytes for the given candidates."""
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(EXPORT_HEADERS)
    for candidate in candidates:
        writer.writerow(_candidate_to_row(candidate))
    return ("\ufeff" + buffer.getvalue()).encode("utf-8")


def generate_excel_bytes(candidates: Iterable[Candidate]) -> bytes:
    """Generate an Excel (.xlsx) workbook in memory with styled headers."""
    wb = Workbook()
    ws = wb.active
    ws.title = "Candidates"

    header_fill = PatternFill(start_color="1E40AF", end_color="1E40AF", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True, size=11)

    ws.append(EXPORT_HEADERS)
    for col_idx in range(1, len(EXPORT_HEADERS) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center")

    for candidate in candidates:
        ws.append(_candidate_to_row(candidate))

    for col in ws.columns:
        max_len = max((len(str(cell.value or "")) for cell in col), default=12)
        col_letter = col[0].column_letter
        ws.column_dimensions[col_letter].width = min(max_len + 4, 42)

    ws.freeze_panes = "A2"

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    return output.getvalue()
