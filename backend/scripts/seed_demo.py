#!/usr/bin/env python3
"""Seed demo data for FaceAttend. Run: python -m scripts.seed_demo (from backend/)."""

import asyncio
import json
import random
import sys
from datetime import date, datetime, time, timedelta, timezone

sys.path.insert(0, "/app")

from sqlalchemy import select, text

from app.core.security import get_password_hash
from app.database import async_session_factory, engine, Base
from app.models.attendance import Attendance
from app.models.face_encoding import FaceEncoding
from app.models.justification import Justification
from app.models.user import User
from app.models.work_schedule import WorkSchedule


DEPARTMENTS = ["Engineering", "Sales", "Design", "Finance", "Marketing", "Operations"]

EMPLOYEES = [
    {"email": "sarah.chen@faceattend.com",   "full_name": "Sarah Chen",      "department": "Engineering", "role": "USER"},
    {"email": "aisha.rahman@faceattend.com",  "full_name": "Aisha Rahman",    "department": "Design",      "role": "USER"},
    {"email": "marcus.webb@faceattend.com",   "full_name": "Marcus Webb",     "department": "Sales",       "role": "USER"},
    {"email": "david.okonkwo@faceattend.com", "full_name": "David Okonkwo",   "department": "Finance",     "role": "USER"},
    {"email": "elena.volkov@faceattend.com",  "full_name": "Elena Volkov",    "department": "Marketing",   "role": "USER"},
    {"email": "priya.nair@faceattend.com",    "full_name": "Priya Nair",      "department": "Engineering", "role": "USER"},
    {"email": "james.holt@faceattend.com",    "full_name": "James Holt",      "department": "Operations",  "role": "USER"},
    {"email": "tom.bradley@faceattend.com",   "full_name": "Tom Bradley",     "department": "Sales",       "role": "USER"},
    {"email": "lina.faraj@faceattend.com",    "full_name": "Lina Faraj",      "department": "Design",      "role": "USER"},
    {"email": "omar.said@faceattend.com",     "full_name": "Omar Said",       "department": "Operations",  "role": "USER"},
    {"email": "mei.zhang@faceattend.com",     "full_name": "Mei Zhang",       "department": "Engineering", "role": "USER"},
    {"email": "karim.hassan@faceattend.com",  "full_name": "Karim Hassan",    "department": "Finance",     "role": "USER"},
]

CUSTOM_SCHEDULES = {
    "sarah.chen@faceattend.com":   {"start_time": time(8, 0),  "end_time": None},        # early bird
    "james.holt@faceattend.com":   {"start_time": None,        "end_time": time(16, 0)}, # late finish
    "omar.said@faceattend.com":    {"start_time": time(10, 0), "end_time": time(15, 0)}, # shifted
}


def rand_encoding() -> str:
    vec = [random.gauss(0, 0.1) for _ in range(128)]
    return json.dumps(vec)


def working_days_back(n: int):
    days = []
    d = date.today()
    while len(days) < n:
        if d.weekday() < 5:
            days.append(d)
        d -= timedelta(days=1)
    return sorted(days)


async def main():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with async_session_factory() as db:
        # ── Admin ──────────────────────────────────────────────────────────
        result = await db.execute(select(User).where(User.email == "admin@faceattend.com"))
        admin = result.scalar_one_or_none()
        if not admin:
            admin = User(
                email="admin@faceattend.com",
                full_name="Rania Mansour",
                hashed_password=get_password_hash("Admin@1234!"),
                role="ADMIN",
                department="HR",
                is_active=True,
            )
            db.add(admin)
            await db.flush()
            print("Created admin: admin@faceattend.com / Admin@1234!")
        else:
            print("Admin already exists — skipping")

        # ── Employees ──────────────────────────────────────────────────────
        user_map: dict[str, User] = {}
        for emp in EMPLOYEES:
            result = await db.execute(select(User).where(User.email == emp["email"]))
            u = result.scalar_one_or_none()
            if not u:
                u = User(
                    email=emp["email"],
                    full_name=emp["full_name"],
                    hashed_password=get_password_hash("Employee@1234!"),
                    role=emp["role"],
                    department=emp["department"],
                    is_active=True,
                )
                db.add(u)
                await db.flush()
                print(f"  Created employee: {emp['full_name']} ({emp['department']})")
            user_map[emp["email"]] = u

        # ── Work Schedules ─────────────────────────────────────────────────
        for email, sched in CUSTOM_SCHEDULES.items():
            u = user_map.get(email)
            if not u:
                continue
            result = await db.execute(select(WorkSchedule).where(WorkSchedule.user_id == u.id))
            ws = result.scalar_one_or_none()
            if not ws:
                ws = WorkSchedule(
                    user_id=u.id,
                    start_time=sched["start_time"],
                    end_time=sched["end_time"],
                )
                db.add(ws)
                print(f"  Schedule for {email}: {sched}")

        # ── Face Encodings ─────────────────────────────────────────────────
        all_users = list(user_map.values())
        for u in all_users:
            result = await db.execute(select(FaceEncoding).where(FaceEncoding.user_id == u.id))
            existing = result.scalars().all()
            needed = 2 - len(existing)
            for i in range(max(0, needed)):
                fe = FaceEncoding(user_id=u.id, encoding=rand_encoding(), image_path=None)
                db.add(fe)
        print("  Face encodings seeded")

        # ── Attendance records (last 10 working days) ──────────────────────
        days = working_days_back(10)
        status_patterns = ["PRESENT", "PRESENT", "PRESENT", "LATE", "ABSENT"]

        for d in days:
            is_today = (d == date.today())
            for idx, u in enumerate(all_users):
                result = await db.execute(
                    select(Attendance).where(Attendance.user_id == u.id, Attendance.date == d)
                )
                if result.scalar_one_or_none():
                    continue

                pattern_status = status_patterns[idx % len(status_patterns)]
                if is_today and idx >= 10:
                    pattern_status = "ABSENT"

                if pattern_status == "ABSENT":
                    rec = Attendance(
                        user_id=u.id,
                        date=d,
                        status="ABSENT",
                        recognized_by="MANUAL",
                    )
                    db.add(rec)
                    continue

                # check_in time
                if pattern_status == "PRESENT":
                    h = random.randint(8, 8)
                    m = random.randint(30, 59)
                elif pattern_status == "LATE":
                    h = random.randint(9, 10)
                    m = random.randint(5, 45)

                check_in_dt = datetime(d.year, d.month, d.day, h, m, 0, tzinfo=timezone.utc)
                check_out_dt = datetime(d.year, d.month, d.day, 14, random.randint(0, 30), 0, tzinfo=timezone.utc)
                if is_today:
                    check_out_dt = None

                rec = Attendance(
                    user_id=u.id,
                    date=d,
                    check_in=check_in_dt,
                    check_out=check_out_dt,
                    status=pattern_status,
                    recognized_by="FACE",
                )
                db.add(rec)

        print("  Attendance records seeded")

        # ── Pending Justifications ─────────────────────────────────────────
        justif_data = [
            {
                "email": "aisha.rahman@faceattend.com",
                "type": "LEAVE",
                "reason": "Annual leave – family travel",
                "date_from": date.today() + timedelta(days=3),
                "date_to": date.today() + timedelta(days=4),
                "signature": "Aisha Rahman",
            },
            {
                "email": "tom.bradley@faceattend.com",
                "type": "JUSTIFICATION",
                "reason": "Sick leave – doctor's certificate attached",
                "date_from": date.today() - timedelta(days=2),
                "date_to": date.today() - timedelta(days=1),
                "signature": "Tom Bradley",
            },
            {
                "email": "david.okonkwo@faceattend.com",
                "type": "JUSTIFICATION",
                "reason": "Absence – transport strike, public transit not operational",
                "date_from": date.today() - timedelta(days=1),
                "date_to": date.today() - timedelta(days=1),
                "signature": "David Okonkwo",
            },
        ]

        for jd in justif_data:
            u = user_map.get(jd["email"])
            if not u:
                continue
            result = await db.execute(
                select(Justification).where(
                    Justification.user_id == u.id,
                    Justification.date_from == jd["date_from"],
                )
            )
            if result.scalar_one_or_none():
                continue
            j = Justification(
                user_id=u.id,
                type=jd["type"],
                reason=jd["reason"],
                date_from=jd["date_from"],
                date_to=jd["date_to"],
                signature=jd["signature"],
                status="PENDING",
            )
            db.add(j)
            print(f"  Justification for {jd['email']}: {jd['type']}")

        await db.commit()
        print("\nSeed complete!")


if __name__ == "__main__":
    asyncio.run(main())
