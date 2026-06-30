from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, require_admin
from app.models.user import User
from app.schemas.schedule import ScheduleResponse, ScheduleUpdateRequest
from app.services import schedule_service

router = APIRouter()


@router.get("/{user_id}/schedule", response_model=ScheduleResponse)
async def get_schedule(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin),
) -> ScheduleResponse:
    return await schedule_service.get_user_schedule(db, user_id)


@router.put("/{user_id}/schedule", response_model=ScheduleResponse)
async def update_schedule(
    user_id: str,
    request: ScheduleUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin),
) -> ScheduleResponse:
    return await schedule_service.update_user_schedule(db, user_id, request)
