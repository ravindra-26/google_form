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
    "Application Status",
    "Recruiter Notes",
    "Previous Companies",
    "Resume Filename",
    "Google Sheets Synced",
    "Registered At",
]

EMPLOYMENT_EXPORT_HEADERS = [
    "Candidate ID",
    "Candidate Name",
    "Mobile Number",
    "Previous Company Name",
    "Company Location",
    "Previous Designation",
    "Date of Joining",
    "Relieving Date",
    "Total Years of Experience",
    "Last Drawn CTC",
    "Expected CTC",
    "Notice Period",
    "Reason for Leaving",
    "Previous HR Name",
    "HR Contact Number",
    "Relieving Letter Available",
    "Experience Letter Available",
    "Last 3 Months Payslips Available",
]


def _format_previous_companies(candidate: Candidate) -> str:
    if not candidate.previous_employments:
        return "None"
    return " | ".join(
        f"{emp.company_name} ({emp.designation}, {emp.date_of_joining.isoformat()} to {emp.relieving_date.isoformat()})"
        for emp in candidate.previous_employments
    )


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
        candidate.application_status,
        candidate.recruiter_notes or "",
        _format_previous_companies(candidate),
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


def _style_header_row(ws, headers: list[str]) -> None:
    header_fill = PatternFill(start_color="1E40AF", end_color="1E40AF", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True, size=11)
    ws.append(headers)
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center")
    ws.freeze_panes = "A2"


def _autofit_columns(ws) -> None:
    for col in ws.columns:
        max_len = max((len(str(cell.value or "")) for cell in col), default=12)
        col_letter = col[0].column_letter
        ws.column_dimensions[col_letter].width = min(max_len + 4, 42)


def generate_excel_bytes(candidates: Iterable[Candidate]) -> bytes:
    """Generate an Excel (.xlsx) workbook with Candidates and Previous Employment sheets."""
    candidate_list = list(candidates)
    wb = Workbook()
    ws = wb.active
    ws.title = "Candidates"

    _style_header_row(ws, EXPORT_HEADERS)
    for candidate in candidate_list:
        ws.append(_candidate_to_row(candidate))
    _autofit_columns(ws)

    emp_ws = wb.create_sheet(title="Previous Employment")
    _style_header_row(emp_ws, EMPLOYMENT_EXPORT_HEADERS)
    for candidate in candidate_list:
        for emp in candidate.previous_employments:
            emp_ws.append(
                [
                    str(candidate.id),
                    candidate.full_name,
                    candidate.mobile_number,
                    emp.company_name,
                    emp.company_location,
                    emp.designation,
                    emp.date_of_joining.isoformat(),
                    emp.relieving_date.isoformat(),
                    emp.total_years_experience,
                    emp.last_drawn_ctc,
                    emp.expected_ctc,
                    emp.notice_period,
                    emp.reason_for_leaving,
                    emp.hr_name,
                    emp.hr_contact_number,
                    "Yes" if emp.relieving_letter_available else "No",
                    "Yes" if emp.experience_letter_available else "No",
                    "Yes" if emp.last_3_months_payslips_available else "No",
                ]
            )
    _autofit_columns(emp_ws)

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    return output.getvalue()
