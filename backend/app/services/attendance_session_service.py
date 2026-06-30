import logging
import math
from datetime import date, datetime, timezone
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.models.attendance import Attendance
from app.models.attendance_session import AttendanceSession
from app.models.classe import Classe
from app.models.enrollment import Enrollment
from app.models.user import User
from app.schemas.attendance import AttendanceResponse
from app.schemas.attendance_session import (
    LocationComparisonResponse,
    SessionCreateRequest,
    SessionResponse,
    StudentCheckInRequest,
)

logger = logging.getLogger(__name__)

MAX_DISTANCE_METERS = 100


def _haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


async def create_session(
    db: AsyncSession, request: SessionCreateRequest, teacher: User
) -> SessionResponse:
    classe_result = await db.execute(select(Classe).where(Classe.id == request.class_id))
    classe = classe_result.scalar_one_or_none()
    if not classe:
        raise HTTPException(status_code=404, detail="Class not found")

    now = datetime.now(timezone.utc)
    today = date.today()

    session = AttendanceSession(
        class_id=request.class_id,
        teacher_id=teacher.id,
        date=today,
        start_time=now,
        teacher_lat=request.teacher_lat,
        teacher_lng=request.teacher_lng,
    )
    db.add(session)
    await db.flush()
    await db.refresh(session)

    teacher_attendance = Attendance(
        user_id=teacher.id,
        session_id=session.id,
        date=today,
        check_in=now,
        status="PRESENT",
        recognized_by="FACE",
        latitude=request.teacher_lat,
        longitude=request.teacher_lng,
    )
    db.add(teacher_attendance)
    await db.flush()

    return SessionResponse(
        id=session.id,
        class_id=session.class_id,
        class_name=classe.name,
        teacher_id=session.teacher_id,
        teacher_name=teacher.full_name,
        date=session.date,
        start_time=session.start_time,
        teacher_lat=session.teacher_lat,
        teacher_lng=session.teacher_lng,
        is_active=session.is_active,
    )


async def get_active_session(db: AsyncSession, class_id: str) -> Optional[SessionResponse]:
    today = date.today()
    result = await db.execute(
        select(AttendanceSession)
        .options(joinedload(AttendanceSession.classe), joinedload(AttendanceSession.teacher))
        .where(
            AttendanceSession.class_id == class_id,
            AttendanceSession.date == today,
            AttendanceSession.is_active == True,
        )
        .order_by(AttendanceSession.start_time.desc())
        .limit(1)
    )
    session = result.unique().scalar_one_or_none()
    if not session:
        return None

    return SessionResponse(
        id=session.id,
        class_id=session.class_id,
        class_name=session.classe.name if session.classe else None,
        teacher_id=session.teacher_id,
        teacher_name=session.teacher.full_name if session.teacher else None,
        date=session.date,
        start_time=session.start_time,
        teacher_lat=session.teacher_lat,
        teacher_lng=session.teacher_lng,
        is_active=session.is_active,
    )


async def end_session(db: AsyncSession, session_id: str, teacher: User) -> SessionResponse:
    query = select(AttendanceSession).options(
        joinedload(AttendanceSession.classe), joinedload(AttendanceSession.teacher)
    ).where(AttendanceSession.id == session_id)
    if teacher.role != "ADMIN":
        query = query.where(AttendanceSession.teacher_id == teacher.id)
    result = await db.execute(query)
    session = result.unique().scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    session.is_active = False
    await db.flush()
    await db.refresh(session)

    return SessionResponse(
        id=session.id,
        class_id=session.class_id,
        class_name=session.classe.name if session.classe else None,
        teacher_id=session.teacher_id,
        teacher_name=session.teacher.full_name if session.teacher else None,
        date=session.date,
        start_time=session.start_time,
        teacher_lat=session.teacher_lat,
        teacher_lng=session.teacher_lng,
        is_active=session.is_active,
    )


async def student_check_in(
    db: AsyncSession, request: StudentCheckInRequest, student: User
) -> AttendanceResponse:
    session_result = await db.execute(
        select(AttendanceSession).where(AttendanceSession.id == request.session_id)
    )
    session = session_result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if not session.is_active:
        raise HTTPException(status_code=400, detail="Session is no longer active")

    enrolled = await db.execute(
        select(Enrollment).where(
            Enrollment.class_id == session.class_id,
            Enrollment.student_id == student.id,
        )
    )
    if not enrolled.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="You are not enrolled in this class")

    today = date.today()
    existing = await db.execute(
        select(Attendance).where(
            Attendance.user_id == student.id, Attendance.date == today
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Already checked in today")

    now = datetime.now(timezone.utc)
    is_late = now.hour >= 9

    if request.latitude is not None and request.longitude is not None and session.teacher_lat is not None and session.teacher_lng is not None:
        distance = _haversine(
            request.latitude, request.longitude,
            session.teacher_lat, session.teacher_lng,
        )
        if distance > MAX_DISTANCE_METERS:
            raise HTTPException(
                status_code=400,
                detail=f"Vous êtes trop loin ({distance:.0f}m). Rapprochez-vous du professeur (max {MAX_DISTANCE_METERS}m)."
            )

    attendance = Attendance(
        user_id=student.id,
        session_id=session.id,
        date=today,
        check_in=now,
        status="LATE" if is_late else "PRESENT",
        recognized_by="FACE",
        latitude=request.latitude,
        longitude=request.longitude,
    )
    db.add(attendance)
    await db.flush()
    await db.refresh(attendance)

    return AttendanceResponse(
        id=attendance.id,
        user_id=attendance.user_id,
        user_name=student.full_name,
        date=attendance.date,
        check_in=attendance.check_in,
        check_out=attendance.check_out,
        status=attendance.status,
        recognized_by=attendance.recognized_by,
        notes=attendance.notes,
    )


async def compare_location(
    db: AsyncSession, session_id: str, student_lat: float, student_lng: float
) -> LocationComparisonResponse:
    result = await db.execute(select(AttendanceSession).where(AttendanceSession.id == session_id))
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.teacher_lat is None or session.teacher_lng is None:
        return LocationComparisonResponse(within_range=True, distance_meters=None)

    distance = _haversine(
        student_lat, student_lng,
        session.teacher_lat, session.teacher_lng,
    )

    return LocationComparisonResponse(
        within_range=distance <= MAX_DISTANCE_METERS,
        distance_meters=round(distance, 1),
        max_distance_meters=MAX_DISTANCE_METERS,
    )
