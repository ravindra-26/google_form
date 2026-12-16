import json
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.candidate import Candidate
from app.models.employment import EmploymentDetail
from app.models.resume import ResumeRecord
from app.schemas.candidate import CandidateCreate, CandidateOut, CandidateRegistrationResponse
from app.services.google_sheets import google_sheets_service
from app.services.storage import delete_resume_file, validate_and_save_resume

router = APIRouter(prefix="/api/candidates", tags=["Candidate Registration"])


@router.post(
    "/register",
    response_model=CandidateRegistrationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register_candidate(
    full_name: str = Form(...),
    mobile_number: str = Form(...),
    whatsapp_number: str = Form(...),
    email: str = Form(...),
    current_location: str = Form(...),
    date_of_birth: str = Form(...),
    qualification: str = Form(...),
    specialization: str = Form(...),
    college_name: str = Form(...),
    university_name: str = Form(...),
    passed_out_year: int = Form(...),
    percentage: str = Form(...),
    experience_level: str = Form(...),
    total_experience: str = Form(...),
    interested_job_role: str = Form(...),
    preferred_job_location: str = Form(...),
    expected_salary: str = Form(...),
    notice_period: str = Form(...),
    previous_employments: Optional[str] = Form(None),
    resume: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> CandidateRegistrationResponse:
    """Register a candidate, store their PDF resume, persist to PostgreSQL, and sync to Google Sheets."""
    parsed_employments = []
    if previous_employments and previous_employments.strip():
        try:
            decoded = json.loads(previous_employments)
            if not isinstance(decoded, list):
                raise ValueError("previous_employments must be a JSON array.")
            parsed_employments = decoded
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Invalid format for previous employment details.",
            )

    try:
        candidate_data = CandidateCreate(
            full_name=full_name,
            mobile_number=mobile_number,
            whatsapp_number=whatsapp_number,
            email=email,
            current_location=current_location,
            date_of_birth=date_of_birth,
            qualification=qualification,
            specialization=specialization,
            college_name=college_name,
            university_name=university_name,
            passed_out_year=passed_out_year,
            percentage=percentage,
            experience_level=experience_level,
            total_experience=total_experience,
            interested_job_role=interested_job_role,
            preferred_job_location=preferred_job_location,
            expected_salary=expected_salary,
            notice_period=notice_period,
            previous_employments=parsed_employments,
        )
    except ValidationError as exc:
        errors = [
            {
                "field": ".".join(str(loc) for loc in err["loc"]),
                "message": err["msg"],
            }
            for err in exc.errors()
        ]
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=errors[0]["message"] if errors else "Invalid form submission.",
        )

    existing_mobile = (
        db.query(Candidate)
        .filter(Candidate.mobile_number == candidate_data.mobile_number)
        .first()
    )
    if existing_mobile:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A candidate with this mobile number is already registered.",
        )

    existing_email = (
        db.query(Candidate)
        .filter(Candidate.email == str(candidate_data.email))
        .first()
    )
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A candidate with this email address is already registered.",
        )

    saved_resume = await validate_and_save_resume(resume)

    candidate = Candidate(
        full_name=candidate_data.full_name,
        mobile_number=candidate_data.mobile_number,
        whatsapp_number=candidate_data.whatsapp_number,
        email=str(candidate_data.email),
        current_location=candidate_data.current_location,
        date_of_birth=candidate_data.date_of_birth,
        qualification=candidate_data.qualification,
        specialization=candidate_data.specialization,
        college_name=candidate_data.college_name,
        university_name=candidate_data.university_name,
        passed_out_year=candidate_data.passed_out_year,
        percentage=candidate_data.percentage,
        experience_level=candidate_data.experience_level,
        total_experience=candidate_data.total_experience,
        interested_job_role=candidate_data.interested_job_role,
        preferred_job_location=candidate_data.preferred_job_location,
        expected_salary=candidate_data.expected_salary,
        notice_period=candidate_data.notice_period,
    )

    try:
        db.add(candidate)
        db.flush()

        for emp in candidate_data.previous_employments:
            db.add(
                EmploymentDetail(
                    candidate_id=candidate.id,
                    company_name=emp.company_name,
                    company_location=emp.company_location,
                    designation=emp.designation,
                    date_of_joining=emp.date_of_joining,
                    relieving_date=emp.relieving_date,
                    total_years_experience=emp.total_years_experience,
                    last_drawn_ctc=emp.last_drawn_ctc,
                    expected_ctc=emp.expected_ctc,
                    notice_period=emp.notice_period,
                    reason_for_leaving=emp.reason_for_leaving,
                    hr_name=emp.hr_name,
                    hr_contact_number=emp.hr_contact_number,
                    relieving_letter_available=emp.relieving_letter_available,
                    experience_letter_available=emp.experience_letter_available,
                    last_3_months_payslips_available=emp.last_3_months_payslips_available,
                )
            )

        resume_record = ResumeRecord(
            candidate_id=candidate.id,
            original_filename=saved_resume.original_filename,
            stored_filename=saved_resume.stored_filename,
            storage_path=saved_resume.storage_path,
            content_type=saved_resume.content_type,
            file_size_bytes=saved_resume.file_size_bytes,
            sha256_hash=saved_resume.sha256_hash,
        )
        db.add(resume_record)
        db.commit()
        db.refresh(candidate)
    except Exception:
        db.rollback()
        delete_resume_file(saved_resume.storage_path)
        raise

    synced, sheets_message = google_sheets_service.sync_candidate(candidate)
    candidate.sheets_synced = synced
    candidate.sheets_sync_status = sheets_message
    db.commit()
    db.refresh(candidate)

    return CandidateRegistrationResponse(
        message="Your application has been submitted successfully!",
        candidate=CandidateOut.model_validate(candidate),
        sheets_synced=synced,
        sheets_message=sheets_message,
    )
