import hashlib
import os
import re
import uuid
from dataclasses import dataclass
from pathlib import Path

from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings

ALLOWED_CONTENT_TYPES = {"application/pdf", "application/x-pdf", "application/octet-stream"}
PDF_MAGIC_HEADER = b"%PDF-"


@dataclass
class SavedResumeInfo:
    original_filename: str
    stored_filename: str
    storage_path: str
    content_type: str
    file_size_bytes: int
    sha256_hash: str


def sanitize_filename(filename: str) -> str:
    """Return a safe filename preserving extension without path traversal characters."""
    base = os.path.basename(filename or "resume.pdf")
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return cleaned[:200] or "resume.pdf"


async def validate_and_save_resume(file: UploadFile) -> SavedResumeInfo:
    """Validate that the uploaded file is a PDF <= 5 MB and persist it securely."""
    settings = get_settings()

    if not file or not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Resume file is required.",
        )

    original_filename = sanitize_filename(file.filename)
    if not original_filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF files (.pdf) are allowed for resume upload.",
        )

    content_type = (file.content_type or "application/pdf").lower()
    if content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file MIME type. Please upload a valid PDF resume.",
        )

    contents = await file.read()
    file_size = len(contents)

    if file_size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded resume file is empty.",
        )

    if file_size > settings.MAX_RESUME_SIZE_BYTES:
        max_mb = settings.MAX_RESUME_SIZE_BYTES / (1024 * 1024)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Resume file size exceeds the maximum limit of {max_mb:.0f} MB.",
        )

    if not contents.startswith(PDF_MAGIC_HEADER):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is not a valid PDF document.",
        )

    sha256_hash = hashlib.sha256(contents).hexdigest()
    stored_filename = f"{uuid.uuid4().hex}.pdf"
    target_path = settings.upload_path / stored_filename

    target_path.write_bytes(contents)

    return SavedResumeInfo(
        original_filename=original_filename,
        stored_filename=stored_filename,
        storage_path=str(target_path),
        content_type="application/pdf",
        file_size_bytes=file_size,
        sha256_hash=sha256_hash,
    )


def delete_resume_file(storage_path: str) -> None:
    """Safely remove a stored resume file from disk if it exists."""
    try:
        path = Path(storage_path)
        if path.is_file():
            path.unlink()
    except OSError:
        pass
