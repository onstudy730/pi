import logging

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import require_admin
from app.database import get_db
from app.models.user import User
from app.schemas.enrollment import (
    EnrollmentCreateRequest,
    EnrollmentResponse,
    ImportExcelResponse,
    PaginatedEnrollmentResponse,
)
from app.services import enrollment_service

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/class/{class_id}", response_model=PaginatedEnrollmentResponse)
async def list_enrollments(
    class_id: str,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    return await enrollment_service.list_enrollments(db, class_id, page=page, limit=limit)


@router.post("", response_model=EnrollmentResponse, status_code=status.HTTP_201_CREATED)
async def create_enrollment(
    request: EnrollmentCreateRequest,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    return await enrollment_service.create_enrollment(db, request)


@router.delete("/{enrollment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_enrollment(
    enrollment_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    await enrollment_service.delete_enrollment(db, enrollment_id)


@router.post("/import/{class_id}", response_model=ImportExcelResponse)
async def import_excel(
    class_id: str,
    file: UploadFile = File(...),
    default_password: str = Form("password123"),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    return await enrollment_service.import_students_excel(db, class_id, file, default_password)
