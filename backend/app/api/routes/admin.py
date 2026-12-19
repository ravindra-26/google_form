from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import FileResponse
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload, selectinload

from app.api.deps import get_current_admin, require_manager_or_owner
from app.core.database import get_db
from app.models.admin import AdminUser
from app.models.candidate import Candidate
from app.models.employment import EmploymentDetail
from app.schemas.candidate import (
    CandidateListResponse,
    CandidateOut,
    CandidateStatusUpdate,
    CandidateUpdate,
    DashboardStats,
)
from app.services.audit import record_activity
from app.services.export import generate_csv_bytes, generate_excel_bytes
from app.services.google_sheets import google_sheets_service
from app.services.storage import delete_resume_file

router = APIRouter(
    prefix="/api/admin",
    tags=["Admin Dashboard"],
    dependencies=[Depends(get_current_admin)],
)


def _apply_candidate_filters(
    query,
    search: Optional[str] = None,
    qualification: Optional[str] = None,
    passed_out_year: Optional[int] = None,
    experience_level: Optional[str] = None,
    interested_job_role: Optional[str] = None,
    preferred_job_location: Optional[str] = None,
):
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Candidate.full_name.ilike(term),
                Candidate.mobile_number.ilike(term),
            )
        )
    if qualification and qualification.strip():
        query = query.filter(Candidate.qualification.ilike(f"%{qualification.strip()}%"))
    if passed_out_year is not None:
        query = query.filter(Candidate.passed_out_year == passed_out_year)
    if experience_level and experience_level.strip():
        query = query.filter(Candidate.experience_level == experience_level.strip())
    if interested_job_role and interested_job_role.strip():
        query = query.filter(
            Candidate.interested_job_role.ilike(f"%{interested_job_role.strip()}%")
        )
    if preferred_job_location and preferred_job_location.strip():
        query = query.filter(
            Candidate.preferred_job_location.ilike(f"%{preferred_job_location.strip()}%")
        )
    return query


@router.get("/stats", response_model=DashboardStats)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> DashboardStats:
    """Return summary metrics and breakdown counts for the admin dashboard."""
    total_candidates = db.query(func.count(Candidate.id)).scalar() or 0
    fresher_count = (
        db.query(func.count(Candidate.id))
        .filter(Candidate.experience_level == "Fresher")
        .scalar()
        or 0
    )
    experienced_count = (
        db.query(func.count(Candidate.id))
        .filter(Candidate.experience_level == "Experienced")
        .scalar()
        or 0
    )
    sheets_synced_count = (
        db.query(func.count(Candidate.id))
        .filter(Candidate.sheets_synced.is_(True))
        .scalar()
        or 0
    )

    qual_rows = (
        db.query(Candidate.qualification, func.count(Candidate.id))
        .group_by(Candidate.qualification)
        .all()
    )
    year_rows = (
        db.query(Candidate.passed_out_year, func.count(Candidate.id))
        .group_by(Candidate.passed_out_year)
        .order_by(Candidate.passed_out_year.desc())
        .all()
    )
    role_rows = (
        db.query(Candidate.interested_job_role, func.count(Candidate.id))
        .group_by(Candidate.interested_job_role)
        .all()
    )

    return DashboardStats(
        total_candidates=total_candidates,
        fresher_count=fresher_count,
        experienced_count=experienced_count,
        sheets_synced_count=sheets_synced_count,
        by_qualification={q: c for q, c in qual_rows},
        by_passed_out_year={str(y): c for y, c in year_rows},
        by_job_role={r: c for r, c in role_rows},
    )


@router.get("/candidates", response_model=CandidateListResponse)
def list_candidates(
    search: Optional[str] = Query(None, description="Search by candidate name or mobile number"),
    qualification: Optional[str] = Query(None),
    passed_out_year: Optional[int] = Query(None),
    experience_level: Optional[str] = Query(None),
    interested_job_role: Optional[str] = Query(None),
    preferred_job_location: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(15, ge=1, le=100),
    db: Session = Depends(get_db),
) -> CandidateListResponse:
    """List registered candidates with search, multi-filter, and pagination."""
    base_query = db.query(Candidate).options(
        joinedload(Candidate.resume),
        selectinload(Candidate.previous_employments),
    )
    filtered_query = _apply_candidate_filters(
        base_query,
        search=search,
        qualification=qualification,
        passed_out_year=passed_out_year,
        experience_level=experience_level,
        interested_job_role=interested_job_role,
        preferred_job_location=preferred_job_location,
    )

    total = filtered_query.count()
    items = (
        filtered_query.order_by(Candidate.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return CandidateListResponse(
        total=total,
        page=page,
        page_size=page_size,
        items=[CandidateOut.model_validate(item) for item in items],
    )


@router.get("/candidates/export")
def export_candidates(
    format: str = Query("csv", pattern="^(csv|xlsx)$"),
    search: Optional[str] = Query(None),
    qualification: Optional[str] = Query(None),
    passed_out_year: Optional[int] = Query(None),
    experience_level: Optional[str] = Query(None),
    interested_job_role: Optional[str] = Query(None),
    preferred_job_location: Optional[str] = Query(None),
    _: AdminUser = Depends(require_manager_or_owner),
    db: Session = Depends(get_db),
) -> Response:
    """Export filtered or all candidate records to CSV or Excel (.xlsx)."""
    base_query = db.query(Candidate).options(
        joinedload(Candidate.resume),
        selectinload(Candidate.previous_employments),
    )
    filtered_query = _apply_candidate_filters(
        base_query,
        search=search,
        qualification=qualification,
        passed_out_year=passed_out_year,
        experience_level=experience_level,
        interested_job_role=interested_job_role,
        preferred_job_location=preferred_job_location,
    )
    candidates = filtered_query.order_by(Candidate.created_at.desc()).all()

    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    if format == "xlsx":
        payload = generate_excel_bytes(candidates)
        return Response(
            content=payload,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": f'attachment; filename="candidates_{timestamp}.xlsx"'
            },
        )

    payload = generate_csv_bytes(candidates)
    return Response(
        content=payload,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="candidates_{timestamp}.csv"'},
    )


@router.get("/candidates/{candidate_id}", response_model=CandidateOut)
def get_candidate(candidate_id: UUID, db: Session = Depends(get_db)) -> CandidateOut:
    """Fetch complete details for a single candidate."""
    candidate = (
        db.query(Candidate)
        .options(
            joinedload(Candidate.resume),
            selectinload(Candidate.previous_employments),
        )
        .filter(Candidate.id == candidate_id)
        .first()
    )
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Candidate not found.",
        )
    return CandidateOut.model_validate(candidate)


@router.patch("/candidates/{candidate_id}/status", response_model=CandidateOut)
def update_candidate_status(
    candidate_id: UUID,
    payload: CandidateStatusUpdate,
    request: Request,
    current_user: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> CandidateOut:
    """Update a candidate's application status and recruiter notes (OWNER, MANAGER_ADMIN, or STAFF)."""
    candidate = (
        db.query(Candidate)
        .options(
            joinedload(Candidate.resume),
            selectinload(Candidate.previous_employments),
        )
        .filter(Candidate.id == candidate_id)
        .first()
    )
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Candidate not found.",
        )

    old_status = candidate.application_status
    candidate.application_status = payload.application_status
    if payload.recruiter_notes is not None:
        candidate.recruiter_notes = payload.recruiter_notes

    record_activity(
        db,
        actor=current_user,
        action="CANDIDATE_STATUS_UPDATED",
        details=(
            f"Updated application status for '{candidate.full_name}' "
            f"from '{old_status}' to '{candidate.application_status}'."
        ),
        request=request,
    )
    db.commit()
    db.refresh(candidate)
    return CandidateOut.model_validate(candidate)


@router.put("/candidates/{candidate_id}", response_model=CandidateOut)
def update_candidate(
    candidate_id: UUID,
    payload: CandidateUpdate,
    _: AdminUser = Depends(require_manager_or_owner),
    db: Session = Depends(get_db),
) -> CandidateOut:
    """Update a candidate's details and optional previous employment records."""
    candidate = (
        db.query(Candidate)
        .options(
            joinedload(Candidate.resume),
            selectinload(Candidate.previous_employments),
        )
        .filter(Candidate.id == candidate_id)
        .first()
    )
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Candidate not found.",
        )

    update_data = payload.model_dump(exclude_unset=True)

    if "mobile_number" in update_data and update_data["mobile_number"] != candidate.mobile_number:
        dup_mobile = (
            db.query(Candidate)
            .filter(
                Candidate.mobile_number == update_data["mobile_number"],
                Candidate.id != candidate_id,
            )
            .first()
        )
        if dup_mobile:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another candidate already uses this mobile number.",
            )

    if "email" in update_data and str(update_data["email"]) != candidate.email:
        dup_email = (
            db.query(Candidate)
            .filter(
                Candidate.email == str(update_data["email"]),
                Candidate.id != candidate_id,
            )
            .first()
        )
        if dup_email:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another candidate already uses this email address.",
            )

    new_employments = update_data.pop("previous_employments", None)

    for key, value in update_data.items():
        if key == "email" and value is not None:
            setattr(candidate, key, str(value))
        else:
            setattr(candidate, key, value)

    if candidate.experience_level == "Fresher":
        candidate.previous_employments.clear()
    elif new_employments is not None:
        if len(new_employments) == 0:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Experienced candidates must have at least one previous employment record.",
            )
        candidate.previous_employments.clear()
        db.flush()
        for emp_data in payload.previous_employments or []:
            candidate.previous_employments.append(
                EmploymentDetail(
                    company_name=emp_data.company_name,
                    company_location=emp_data.company_location,
                    designation=emp_data.designation,
                    date_of_joining=emp_data.date_of_joining,
                    relieving_date=emp_data.relieving_date,
                    total_years_experience=emp_data.total_years_experience,
                    last_drawn_ctc=emp_data.last_drawn_ctc,
                    expected_ctc=emp_data.expected_ctc,
                    notice_period=emp_data.notice_period,
                    reason_for_leaving=emp_data.reason_for_leaving,
                    hr_name=emp_data.hr_name,
                    hr_contact_number=emp_data.hr_contact_number,
                    relieving_letter_available=emp_data.relieving_letter_available,
                    experience_letter_available=emp_data.experience_letter_available,
                    last_3_months_payslips_available=emp_data.last_3_months_payslips_available,
                )
            )

    db.commit()
    db.refresh(candidate)
    return CandidateOut.model_validate(candidate)


@router.delete("/candidates/{candidate_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_candidate(
    candidate_id: UUID,
    request: Request,
    current_user: AdminUser = Depends(require_manager_or_owner),
    db: Session = Depends(get_db),
) -> Response:
    """Delete a candidate record and remove their stored resume file (OWNER or MANAGER_ADMIN)."""
    candidate = (
        db.query(Candidate)
        .options(
            joinedload(Candidate.resume),
            selectinload(Candidate.previous_employments),
        )
        .filter(Candidate.id == candidate_id)
        .first()
    )
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Candidate not found.",
        )

    candidate_name = candidate.full_name
    resume_path = candidate.resume.storage_path if candidate.resume else None
    db.delete(candidate)
    record_activity(
        db,
        actor=current_user,
        action="CANDIDATE_DELETED",
        details=f"Deleted candidate record '{candidate_name}'.",
        request=request,
    )
    db.commit()

    if resume_path:
        delete_resume_file(resume_path)

    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/candidates/{candidate_id}/resume")
def download_candidate_resume(candidate_id: UUID, db: Session = Depends(get_db)) -> FileResponse:
    """Download the stored PDF resume for a candidate."""
    candidate = (
        db.query(Candidate)
        .options(
            joinedload(Candidate.resume),
            selectinload(Candidate.previous_employments),
        )
        .filter(Candidate.id == candidate_id)
        .first()
    )
    if not candidate or not candidate.resume:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found for this candidate.",
        )

    file_path = Path(candidate.resume.storage_path)
    if not file_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume file is missing from storage.",
        )

    return FileResponse(
        path=str(file_path),
        media_type="application/pdf",
        filename=candidate.resume.original_filename,
    )


@router.post("/candidates/{candidate_id}/sync-sheets", response_model=CandidateOut)
def retry_sheets_sync(
    candidate_id: UUID,
    _: AdminUser = Depends(require_manager_or_owner),
    db: Session = Depends(get_db),
) -> CandidateOut:
    """Manually trigger Google Sheets synchronization for a candidate."""
    candidate = (
        db.query(Candidate)
        .options(
            joinedload(Candidate.resume),
            selectinload(Candidate.previous_employments),
        )
        .filter(Candidate.id == candidate_id)
        .first()
    )
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Candidate not found.",
        )

    synced, message = google_sheets_service.sync_candidate(candidate)
    candidate.sheets_synced = synced
    candidate.sheets_sync_status = message
    db.commit()
    db.refresh(candidate)
    return CandidateOut.model_validate(candidate)
