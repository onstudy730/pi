"""Attendance service: check-in/out, history, reports."""

import csv
import io
import logging
from datetime import date, datetime, timezone
from typing import Dict, List, Optional

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.models.attendance import Attendance
from app.models.user import User
from app.schemas.attendance import (
    AttendanceResponse,
    AttendanceUpdateRequest,
    CheckInRequest,
    CheckOutRequest,
    DailyReportResponse,
    MonthlyReportResponse,
    PaginatedAttendanceResponse,
)

logger = logging.getLogger(__name__)


def _to_attendance_response(rec: Attendance, user: Optional[User] = None) -> AttendanceResponse:
    name = user.full_name if user else (rec.user.full_name if rec.user else None)
    return AttendanceResponse(
        id=rec.id,
        user_id=rec.user_id,
        user_name=name,
        date=rec.date,
        check_in=rec.check_in,
        check_out=rec.check_out,
        status=rec.status,
        recognized_by=rec.recognized_by,
        notes=rec.notes,
    )


async def check_in(db: AsyncSession, user_id: str, method: str = "FACE") -> AttendanceResponse:
    """Record a check-in for a user today.

    If an ABSENT record already exists (e.g. from seeding or a previous
    auto-absence), it is updated in-place instead of raising a conflict.
    """
    user_result = await db.execute(select(User).where(User.id == user_id))
    user = user_result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    today = date.today()
    existing_result = await db.execute(
        select(Attendance).where(Attendance.user_id == user_id, Attendance.date == today)
    )
    existing = existing_result.scalar_one_or_none()

    if existing and existing.status != "ABSENT":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Check-in already recorded for today",
        )

    now = datetime.now(timezone.utc)
    from app.services.schedule_service import get_effective_start_time
    start_time = await get_effective_start_time(db, user_id)
    is_late = now.time().replace(tzinfo=None) > start_time
    new_status = "LATE" if is_late else "PRESENT"

    if existing:
        # Upgrade ABSENT → PRESENT/LATE
        existing.check_in = now
        existing.status = new_status
        existing.recognized_by = method.upper()
        await db.flush()
        await db.refresh(existing)
        return _to_attendance_response(existing, user)

    attendance = Attendance(
        user_id=user_id,
        date=today,
        check_in=now,
        status=new_status,
        recognized_by=method.upper(),
    )
    db.add(attendance)
    await db.flush()
    await db.refresh(attendance)
    return _to_attendance_response(attendance, user)


async def check_out(db: AsyncSession, user_id: str) -> AttendanceResponse:
    """Record a check-out for a user today."""
    today = date.today()
    result = await db.execute(
        select(Attendance).where(Attendance.user_id == user_id, Attendance.date == today)
    )
    attendance = result.scalar_one_or_none()
    if not attendance or not attendance.check_in:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No check-in found for today",
        )

    attendance.check_out = datetime.now(timezone.utc)
    await db.flush()
    await db.refresh(attendance)

    user_result = await db.execute(select(User).where(User.id == user_id))
    user = user_result.scalar_one_or_none()
    return _to_attendance_response(attendance, user)


async def list_attendance(
    db: AsyncSession,
    user_id: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    status_filter: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
) -> PaginatedAttendanceResponse:
    query = select(Attendance).options(joinedload(Attendance.user))
    if user_id:
        query = query.where(Attendance.user_id == user_id)
    if date_from:
        query = query.where(Attendance.date >= date_from)
    if date_to:
        query = query.where(Attendance.date <= date_to)
    if status_filter:
        query = query.where(Attendance.status == status_filter.upper())
    query = query.order_by(Attendance.date.desc(), Attendance.check_in.desc().nullslast())

    total_result = await db.execute(select(func.count()).select_from(query.subquery()))
    total = total_result.scalar() or 0

    result = await db.execute(query.offset((page - 1) * limit).limit(limit))
    records = result.scalars().all()

    return PaginatedAttendanceResponse(
        items=[_to_attendance_response(r) for r in records],
        total=total,
        page=page,
        limit=limit,
    )


async def get_attendance(db: AsyncSession, attendance_id: str) -> AttendanceResponse:
    result = await db.execute(
        select(Attendance).options(joinedload(Attendance.user)).where(Attendance.id == attendance_id)
    )
    rec = result.scalar_one_or_none()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attendance record not found")
    return _to_attendance_response(rec)


async def update_attendance(
    db: AsyncSession, attendance_id: str, request: AttendanceUpdateRequest
) -> AttendanceResponse:
    result = await db.execute(
        select(Attendance).options(joinedload(Attendance.user)).where(Attendance.id == attendance_id)
    )
    rec = result.scalar_one_or_none()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attendance record not found")
    for field, value in request.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(rec, field, value)
    await db.flush()
    await db.refresh(rec)
    return _to_attendance_response(rec)


async def daily_report(db: AsyncSession, report_date: date) -> DailyReportResponse:
    """Daily attendance report.

    Absent list shows the real names of users who have not checked in yet.
    Only active non-admin users are counted.
    """
    users_result = await db.execute(
        select(User).where(
            User.is_active == True,
            User.role != "ADMIN",
            User.department.is_not(None),
        )
    )
    all_users = users_result.scalars().all()
    total_users = len(all_users)

    att_result = await db.execute(
        select(Attendance).where(Attendance.date == report_date)
    )
    records = att_result.scalars().all()

    present_records = [r for r in records if r.status == "PRESENT"]
    late_records    = [r for r in records if r.status == "LATE"]

    # Build sets of user IDs that have actually checked in
    checked_in_ids = {r.user_id for r in records if r.status in ("PRESENT", "LATE")}

    # Absent = active employees with no present/late record today
    absent_users = [u for u in all_users if u.id not in checked_in_ids]

    # Resolve names for present/late (fetch users by ID)
    user_map = {u.id: u.full_name for u in all_users}
    present_names = [user_map.get(r.user_id, "Unknown") for r in present_records]
    late_names    = [user_map.get(r.user_id, "Unknown") for r in late_records]
    absent_names  = [u.full_name for u in absent_users]

    return DailyReportResponse(
        date=report_date,
        total_users=total_users,
        present=len(present_records),
        absent=len(absent_users),
        late=len(late_records),
        present_list=present_names,
        late_list=late_names,
        absent_list=absent_names,
    )


async def monthly_report(db: AsyncSession, year: int, month: int) -> MonthlyReportResponse:
    """Monthly attendance report.

    Fixes:
    - Status comparison is case-insensitive (DB stores uppercase "PRESENT" etc.)
    - Future days are skipped — they cannot have attendance yet.
    - Only active non-admin users are counted.
    """
    import calendar

    users_result = await db.execute(
        select(User).where(
            User.is_active == True,
            User.role != "ADMIN",
            User.department.is_not(None),
        )
    )
    total_users = len(users_result.scalars().all())

    _, last_day = calendar.monthrange(year, month)
    start_date = date(year, month, 1)
    end_date = date(year, month, last_day)
    today = date.today()

    result = await db.execute(
        select(Attendance).where(
            Attendance.date >= start_date, Attendance.date <= end_date
        )
    )
    records = result.scalars().all()

    # Build daily map with lowercase keys matching the JSON response shape
    daily_map: Dict[date, Dict[str, int]] = {}
    for rec in records:
        if rec.date not in daily_map:
            daily_map[rec.date] = {"present": 0, "absent": 0, "late": 0}
        # rec.status is uppercase ("PRESENT"/"LATE"/"ABSENT") — normalise to lowercase key
        key = rec.status.lower()
        if key in daily_map[rec.date]:
            daily_map[rec.date][key] += 1

    daily_stats = []
    total_rate = 0.0
    counted_days = 0

    for d in range(1, last_day + 1):
        current_date = date(year, month, d)

        # Skip dates in the future — they have no real attendance data
        if current_date > today:
            continue

        stats = daily_map.get(current_date, {"present": 0, "absent": 0, "late": 0})
        present_count = stats["present"]
        late_count    = stats["late"]
        absent_count  = (total_users - present_count - late_count) if total_users > 0 else 0

        day_rate = ((present_count + late_count) / total_users * 100) if total_users > 0 else 0
        total_rate += day_rate
        counted_days += 1

        daily_stats.append({
            "date":    current_date.isoformat(),
            "present": present_count,
            "late":    late_count,
            "absent":  max(0, absent_count),
            "rate":    round(day_rate, 2),
        })

    avg_rate = round(total_rate / counted_days, 2) if counted_days > 0 else 0

    return MonthlyReportResponse(
        year=year,
        month=month,
        total_users=total_users,
        total_days=counted_days,
        average_daily_rate=avg_rate,
        daily_stats=daily_stats,
    )


async def export_csv(db: AsyncSession, month: int, year: int) -> bytes:
    import calendar
    start_date = date(year, month, 1)
    _, last_day = calendar.monthrange(year, month)
    end_date = date(year, month, last_day)

    result = await db.execute(
        select(Attendance)
        .options(joinedload(Attendance.user))
        .where(Attendance.date >= start_date, Attendance.date <= end_date)
        .order_by(Attendance.date, Attendance.user_id)
    )
    records = result.scalars().all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Date", "User ID", "User Name", "Check In", "Check Out", "Status", "Method"])
    for rec in records:
        writer.writerow([
            rec.date.isoformat(),
            rec.user_id,
            rec.user.full_name if rec.user else "",
            rec.check_in.isoformat() if rec.check_in else "",
            rec.check_out.isoformat() if rec.check_out else "",
            rec.status,
            rec.recognized_by,
        ])
    return output.getvalue().encode("utf-8")
