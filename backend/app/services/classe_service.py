import logging
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.models.classe import Classe
from app.models.enrollment import Enrollment
from app.models.user import User
from app.schemas.classe import (
    ClasseCreateRequest,
    ClasseResponse,
    ClasseUpdateRequest,
    PaginatedClasseResponse,
)

logger = logging.getLogger(__name__)


async def create_classe(
    db: AsyncSession, request: ClasseCreateRequest, current_user: User
) -> ClasseResponse:
    teacher_id = request.teacher_id or current_user.id
    if request.teacher_id:
        teacher_result = await db.execute(select(User).where(User.id == request.teacher_id))
        if not teacher_result.scalar_one_or_none():
            raise HTTPException(status_code=404, detail="Teacher not found")

    classe = Classe(
        name=request.name,
        description=request.description,
        teacher_id=teacher_id,
    )
    db.add(classe)
    await db.flush()
    await db.refresh(classe)
    return await _to_response(db, classe)


async def list_classes(
    db: AsyncSession,
    teacher_id: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
) -> PaginatedClasseResponse:
    query = select(Classe)

    if teacher_id:
        query = query.where(Classe.teacher_id == teacher_id)

    total_result = await db.execute(select(func.count()).select_from(query.subquery()))
    total = total_result.scalar() or 0

    offset = (page - 1) * limit
    query = query.options(joinedload(Classe.teacher)).order_by(Classe.created_at.desc()).offset(offset).limit(limit)
    result = await db.execute(query)
    classes = result.unique().scalars().all()

    items = []
    for c in classes:
        items.append(await _to_response(db, c))

    return PaginatedClasseResponse(items=items, total=total, page=page, limit=limit)


async def get_classe(db: AsyncSession, classe_id: str) -> ClasseResponse:
    result = await db.execute(
        select(Classe).options(joinedload(Classe.teacher)).where(Classe.id == classe_id)
    )
    classe = result.unique().scalar_one_or_none()
    if not classe:
        raise HTTPException(status_code=404, detail="Class not found")
    return await _to_response(db, classe)


async def update_classe(
    db: AsyncSession, classe_id: str, request: ClasseUpdateRequest
) -> ClasseResponse:
    result = await db.execute(select(Classe).where(Classe.id == classe_id))
    classe = result.scalar_one_or_none()
    if not classe:
        raise HTTPException(status_code=404, detail="Class not found")

    update_data = request.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if value is not None:
            setattr(classe, field, value)

    await db.flush()
    await db.refresh(classe)
    return await _to_response(db, classe)


async def delete_classe(db: AsyncSession, classe_id: str) -> None:
    result = await db.execute(select(Classe).where(Classe.id == classe_id))
    classe = result.scalar_one_or_none()
    if not classe:
        raise HTTPException(status_code=404, detail="Class not found")
    await db.delete(classe)
    await db.flush()


async def get_teacher_classes(db: AsyncSession, teacher_id: str) -> PaginatedClasseResponse:
    return await list_classes(db, teacher_id=teacher_id, limit=100)


async def get_student_classes(db: AsyncSession, student_id: str) -> PaginatedClasseResponse:
    query = (
        select(Classe)
        .join(Enrollment, Enrollment.class_id == Classe.id)
        .where(Enrollment.student_id == student_id)
        .options(joinedload(Classe.teacher))
    )
    result = await db.execute(query)
    classes = result.unique().scalars().all()

    items = []
    for c in classes:
        items.append(await _to_response(db, c))

    return PaginatedClasseResponse(items=items, total=len(items), page=1, limit=100)


async def _to_response(db: AsyncSession, classe: Classe) -> ClasseResponse:
    count_result = await db.execute(
        select(func.count()).select_from(
            select(Enrollment).where(Enrollment.class_id == classe.id).subquery()
        )
    )
    student_count = count_result.scalar() or 0

    return ClasseResponse(
        id=classe.id,
        name=classe.name,
        description=classe.description,
        teacher_id=classe.teacher_id,
        teacher_name=classe.teacher.full_name if classe.teacher else None,
        student_count=student_count,
        created_at=classe.created_at,
    )
