import logging

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user, require_admin
from app.database import get_db
from app.models.classe import Classe
from app.models.enrollment import Enrollment
from app.models.user import User
from app.schemas.classe import (
    ClasseCreateRequest,
    ClasseResponse,
    ClasseUpdateRequest,
    PaginatedClasseResponse,
)
from app.schemas.user import UserResponse
from app.services import classe_service

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/me", response_model=PaginatedClasseResponse)
async def get_my_classes(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role == "ADMIN":
        return await classe_service.list_classes(db, page=1, limit=100)
    return await classe_service.get_teacher_classes(db, current_user.id)


@router.get("/my-enrolled", response_model=PaginatedClasseResponse)
async def get_enrolled_classes(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await classe_service.get_student_classes(db, current_user.id)


@router.get("", response_model=PaginatedClasseResponse)
async def list_classes(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    return await classe_service.list_classes(db, page=page, limit=limit)


@router.post("", response_model=ClasseResponse, status_code=status.HTTP_201_CREATED)
async def create_classe(
    request: ClasseCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return await classe_service.create_classe(db, request, current_user)


@router.get("/{classe_id}", response_model=ClasseResponse)
async def get_classe(
    classe_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return await classe_service.get_classe(db, classe_id)


@router.get("/{classe_id}/students", response_model=list[UserResponse])
async def get_classe_students(
    classe_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    classe_result = await db.execute(select(Classe).where(Classe.id == classe_id))
    classe = classe_result.scalar_one_or_none()
    if not classe:
        raise HTTPException(status_code=404, detail="Class not found")
    if current_user.role not in ("ADMIN", "TEACHER"):
        raise HTTPException(status_code=403, detail="Only teachers and admins can view students")
    if current_user.role == "TEACHER" and classe.teacher_id != current_user.id:
        raise HTTPException(status_code=403, detail="You are not the teacher of this class")

    result = await db.execute(
        select(User)
        .join(Enrollment, Enrollment.student_id == User.id)
        .where(Enrollment.class_id == classe_id, User.is_active == True)
        .order_by(User.full_name)
    )
    students = result.scalars().all()
    return [UserResponse(
        id=s.id,
        email=s.email,
        full_name=s.full_name,
        role=s.role,
        department=s.department,
        is_active=s.is_active,
        created_at=s.created_at,
    ) for s in students]


@router.put("/{classe_id}", response_model=ClasseResponse)
async def update_classe(
    classe_id: str,
    request: ClasseUpdateRequest,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    return await classe_service.update_classe(db, classe_id, request)


@router.delete("/{classe_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_classe(
    classe_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    await classe_service.delete_classe(db, classe_id)
