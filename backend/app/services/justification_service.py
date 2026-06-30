import logging
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.models.justification import Justification
from app.models.user import User
from app.schemas.justification import (
    JustificationCreateRequest,
    JustificationResponse,
    JustificationReviewRequest,
)

logger = logging.getLogger(__name__)


def _to_response(j: Justification) -> JustificationResponse:
    return JustificationResponse(
        id=j.id,
        user_id=j.user_id,
        user_name=j.user.full_name if j.user else None,
        type=j.type,
        reason=j.reason,
        date_from=j.date_from,
        date_to=j.date_to,
        proof_file_path=j.proof_file_path,
        signature=j.signature,
        status=j.status,
        reviewed_by=j.reviewed_by,
        reviewed_at=j.reviewed_at,
        created_at=j.created_at,
    )


async def submit_justification(
    db: AsyncSession,
    user_id: str,
    request: JustificationCreateRequest,
    proof_file_path: Optional[str] = None,
) -> JustificationResponse:
    j = Justification(
        user_id=user_id,
        type=request.type.upper(),
        reason=request.reason,
        date_from=request.date_from,
        date_to=request.date_to,
        proof_file_path=proof_file_path,
        signature=request.signature,
        status="PENDING",
    )
    db.add(j)
    await db.flush()

    result = await db.execute(
        select(Justification)
        .options(joinedload(Justification.user))
        .where(Justification.id == j.id)
    )
    j = result.scalar_one()
    return _to_response(j)


async def list_justifications(
    db: AsyncSession,
    status_filter: Optional[str] = None,
    user_id: Optional[str] = None,
) -> List[JustificationResponse]:
    query = (
        select(Justification)
        .options(joinedload(Justification.user))
        .order_by(Justification.created_at.desc())
    )
    if status_filter:
        query = query.where(Justification.status == status_filter.upper())
    if user_id:
        query = query.where(Justification.user_id == user_id)

    result = await db.execute(query)
    return [_to_response(j) for j in result.scalars().all()]


async def review_justification(
    db: AsyncSession, justification_id: str, admin_id: str, request: JustificationReviewRequest
) -> JustificationResponse:
    new_status = request.status.upper()
    if new_status not in ("APPROVED", "DENIED"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="status must be APPROVED or DENIED")

    result = await db.execute(
        select(Justification)
        .options(joinedload(Justification.user))
        .where(Justification.id == justification_id)
    )
    j = result.scalar_one_or_none()
    if not j:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Justification not found")

    j.status = new_status
    j.reviewed_by = admin_id
    j.reviewed_at = datetime.now(timezone.utc)
    await db.flush()
    await db.refresh(j)

    result = await db.execute(
        select(Justification)
        .options(joinedload(Justification.user))
        .where(Justification.id == justification_id)
    )
    j = result.scalar_one()
    return _to_response(j)
