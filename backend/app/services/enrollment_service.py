import io
import logging
from typing import List

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.models.classe import Classe
from app.models.enrollment import Enrollment
from app.models.user import User
from app.schemas.enrollment import (
    EnrollmentCreateRequest,
    EnrollmentResponse,
    ImportExcelResponse,
    PaginatedEnrollmentResponse,
)
from app.core.security import get_password_hash

logger = logging.getLogger(__name__)


async def create_enrollment(
    db: AsyncSession, request: EnrollmentCreateRequest
) -> EnrollmentResponse:
    student_result = await db.execute(select(User).where(User.id == request.student_id))
    student = student_result.scalar_one_or_none()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    classe_result = await db.execute(select(Classe).where(Classe.id == request.class_id))
    if not classe_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Class not found")

    existing = await db.execute(
        select(Enrollment).where(
            Enrollment.class_id == request.class_id,
            Enrollment.student_id == request.student_id,
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Student already enrolled in this class")

    enrollment = Enrollment(class_id=request.class_id, student_id=request.student_id)
    db.add(enrollment)
    await db.flush()
    await db.refresh(enrollment)

    return EnrollmentResponse(
        id=enrollment.id,
        class_id=enrollment.class_id,
        student_id=enrollment.student_id,
        student_name=student.full_name,
        student_email=student.email,
    )


async def list_enrollments(
    db: AsyncSession,
    class_id: str,
    page: int = 1,
    limit: int = 20,
) -> PaginatedEnrollmentResponse:
    query = (
        select(Enrollment)
        .options(joinedload(Enrollment.student))
        .where(Enrollment.class_id == class_id)
    )

    total_result = await db.execute(
        select(func.count()).select_from(
            select(Enrollment).where(Enrollment.class_id == class_id).subquery()
        )
    )
    total = total_result.scalar() or 0

    offset = (page - 1) * limit
    query = query.order_by(Enrollment.created_at.desc()).offset(offset).limit(limit)
    result = await db.execute(query)
    enrollments = result.scalars().all()

    items = [
        EnrollmentResponse(
            id=e.id,
            class_id=e.class_id,
            student_id=e.student_id,
            student_name=e.student.full_name if e.student else None,
            student_email=e.student.email if e.student else None,
        )
        for e in enrollments
    ]

    return PaginatedEnrollmentResponse(items=items, total=total, page=page, limit=limit)


async def delete_enrollment(db: AsyncSession, enrollment_id: str) -> None:
    result = await db.execute(select(Enrollment).where(Enrollment.id == enrollment_id))
    enrollment = result.scalar_one_or_none()
    if not enrollment:
        raise HTTPException(status_code=404, detail="Enrollment not found")
    await db.delete(enrollment)
    await db.flush()


async def import_students_excel(
    db: AsyncSession, class_id: str, file: UploadFile, default_password: str = "password123"
) -> ImportExcelResponse:
    try:
        import openpyxl
    except ImportError:
        raise HTTPException(status_code=500, detail="openpyxl not installed")

    content = await file.read()
    wb = openpyxl.load_workbook(io.BytesIO(content))
    ws = wb.active

    total = 0
    created = 0
    skipped = 0
    errors: List[str] = []

    for row in ws.iter_rows(min_row=2, values_only=True):
        total += 1
        try:
            email = str(row[0]).strip() if row[0] else ""
            full_name = str(row[1]).strip() if len(row) > 1 and row[1] else ""

            if not email or not full_name:
                skipped += 1
                errors.append(f"Row {total + 1}: missing email or name")
                continue

            existing = await db.execute(select(User).where(User.email == email))
            user = existing.scalar_one_or_none()

            if not user:
                user = User(
                    email=email,
                    full_name=full_name,
                    hashed_password=get_password_hash(default_password),
                    role="USER",
                )
                db.add(user)
                await db.flush()
                await db.refresh(user)

            enrolled = await db.execute(
                select(Enrollment).where(
                    Enrollment.class_id == class_id,
                    Enrollment.student_id == user.id,
                )
            )
            if not enrolled.scalar_one_or_none():
                enrollment = Enrollment(class_id=class_id, student_id=user.id)
                db.add(enrollment)
                await db.flush()

            created += 1
        except Exception as e:
            skipped += 1
            errors.append(f"Row {total + 1}: {str(e)}")

    return ImportExcelResponse(total=total, created=created, skipped=skipped, errors=errors)
