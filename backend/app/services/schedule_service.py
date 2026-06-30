from datetime import time
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.models.work_schedule import DEFAULT_END_TIME, DEFAULT_START_TIME, WorkSchedule
from app.schemas.schedule import ScheduleResponse, ScheduleUpdateRequest


async def get_user_schedule(db: AsyncSession, user_id: str) -> ScheduleResponse:
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    result = await db.execute(select(WorkSchedule).where(WorkSchedule.user_id == user_id))
    ws = result.scalar_one_or_none()

    return ScheduleResponse(
        user_id=user_id,
        start_time=ws.start_time if ws else None,
        end_time=ws.end_time if ws else None,
        effective_start=ws.start_time if ws and ws.start_time else DEFAULT_START_TIME,
        effective_end=ws.end_time if ws and ws.end_time else DEFAULT_END_TIME,
    )


async def update_user_schedule(
    db: AsyncSession, user_id: str, request: ScheduleUpdateRequest
) -> ScheduleResponse:
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    result = await db.execute(select(WorkSchedule).where(WorkSchedule.user_id == user_id))
    ws = result.scalar_one_or_none()

    if ws is None:
        ws = WorkSchedule(user_id=user_id)
        db.add(ws)

    ws.start_time = request.start_time
    ws.end_time = request.end_time
    await db.flush()
    await db.refresh(ws)

    return ScheduleResponse(
        user_id=user_id,
        start_time=ws.start_time,
        end_time=ws.end_time,
        effective_start=ws.start_time if ws.start_time else DEFAULT_START_TIME,
        effective_end=ws.end_time if ws.end_time else DEFAULT_END_TIME,
    )


async def get_effective_start_time(db: AsyncSession, user_id: str) -> time:
    result = await db.execute(select(WorkSchedule).where(WorkSchedule.user_id == user_id))
    ws = result.scalar_one_or_none()
    if ws and ws.start_time:
        return ws.start_time
    return DEFAULT_START_TIME
