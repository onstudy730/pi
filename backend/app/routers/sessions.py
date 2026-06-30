import logging

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.attendance import AttendanceResponse
from app.schemas.attendance_session import (
    LocationComparisonResponse,
    SessionCreateRequest,
    SessionResponse,
    StudentCheckInRequest,
)
from app.services import attendance_session_service

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("", response_model=SessionResponse, status_code=status.HTTP_201_CREATED)
async def create_session(
    request: SessionCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await attendance_session_service.create_session(db, request, current_user)


@router.get("/active/{class_id}", response_model=SessionResponse)
async def get_active_session(
    class_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    session = await attendance_session_service.get_active_session(db, class_id)
    if not session:
        raise HTTPException(status_code=404, detail="No active session for this class")
    return session


@router.post("/{session_id}/end", response_model=SessionResponse)
async def end_session(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await attendance_session_service.end_session(db, session_id, current_user)


@router.post("/check-in", response_model=AttendanceResponse, status_code=status.HTTP_201_CREATED)
async def student_check_in(
    request: StudentCheckInRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await attendance_session_service.student_check_in(db, request, current_user)


@router.post("/{session_id}/compare-location", response_model=LocationComparisonResponse)
async def compare_location(
    session_id: str,
    lat: float = Query(...),
    lng: float = Query(...),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return await attendance_session_service.compare_location(db, session_id, lat, lng)
