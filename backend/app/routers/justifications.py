import os
import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.dependencies import get_current_user, get_db, require_admin
from app.models.user import User
from app.schemas.justification import (
    JustificationCreateRequest,
    JustificationResponse,
    JustificationReviewRequest,
)
from app.services import justification_service

router = APIRouter()


@router.post("", response_model=JustificationResponse, status_code=201)
async def submit_justification(
    type: str = Form("JUSTIFICATION"),
    reason: str = Form(...),
    date_from: str = Form(...),
    date_to: str = Form(...),
    signature: Optional[str] = Form(None),
    proof_file: Optional[UploadFile] = File(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> JustificationResponse:
    from datetime import date as date_type
    proof_path = None
    if proof_file:
        upload_dir = os.path.join(settings.upload_dir, "proofs")
        os.makedirs(upload_dir, exist_ok=True)
        ext = os.path.splitext(proof_file.filename or "")[-1]
        fname = f"{uuid.uuid4()}{ext}"
        fpath = os.path.join(upload_dir, fname)
        content = await proof_file.read()
        with open(fpath, "wb") as f:
            f.write(content)
        proof_path = f"proofs/{fname}"

    request = JustificationCreateRequest(
        type=type,
        reason=reason,
        date_from=date_type.fromisoformat(date_from),
        date_to=date_type.fromisoformat(date_to),
        signature=signature,
    )
    return await justification_service.submit_justification(db, current_user.id, request, proof_path)


@router.get("", response_model=List[JustificationResponse])
async def list_justifications(
    status: Optional[str] = Query(None),
    user_id: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[JustificationResponse]:
    uid = None if current_user.role == "ADMIN" else current_user.id
    if user_id and current_user.role == "ADMIN":
        uid = user_id
    return await justification_service.list_justifications(db, status, uid)


@router.put("/{justification_id}/review", response_model=JustificationResponse)
async def review_justification(
    justification_id: str,
    request: JustificationReviewRequest,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin),
) -> JustificationResponse:
    return await justification_service.review_justification(db, justification_id, admin.id, request)
