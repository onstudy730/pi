#!/usr/bin/env python3
"""
Full data seeder for version1_face.
Inserts 3 months of realistic attendance, approved/denied/pending
justifications, and verifies schedule overrides.
Run: docker exec version1_face_api python scripts/seed_full.py
"""

import asyncio
import json
import random
import sys
from datetime import date, datetime, time, timedelta, timezone

sys.path.insert(0, "/app")

from sqlalchemy import select, delete

from app.core.security import get_password_hash
from app.database import async_session_factory, engine, Base
from app.models.attendance import Attendance
from app.models.face_encoding import FaceEncoding
from app.models.justification import Justification
from app.models.user import User
from app.models.work_schedule import WorkSchedule, DEFAULT_START_TIME, DEFAULT_END_TIME

# ──────────────────────────────────────────────────────────────────
# Config
# ──────────────────────────────────────────────────────────────────
DEPARTMENTS = ["Engineering", "Sales", "Design", "Finance", "Marketing", "Operations"]

EMPLOYEES = [
    {"email": "sarah.chen@faceattend.com",   "full_name": "Sarah Chen",    "department": "Engineering", "role": "USER"},
    {"email": "aisha.rahman@faceattend.com",  "full_name": "Aisha Rahman",  "department": "Design",      "role": "USER"},
    {"email": "marcus.webb@faceattend.com",   "full_name": "Marcus Webb",   "department": "Sales",       "role": "USER"},
    {"email": "david.okonkwo@faceattend.com", "full_name": "David Okonkwo", "department": "Finance",     "role": "USER"},
    {"email": "elena.volkov@faceattend.com",  "full_name": "Elena Volkov",  "department": "Marketing",   "role": "USER"},
    {"email": "priya.nair@faceattend.com",    "full_name": "Priya Nair",    "department": "Engineering", "role": "USER"},
    {"email": "james.holt@faceattend.com",    "full_name": "James Holt",    "department": "Operations",  "role": "USER"},
    {"email": "tom.bradley@faceattend.com",   "full_name": "Tom Bradley",   "department": "Sales",       "role": "USER"},
    {"email": "lina.faraj@faceattend.com",    "full_name": "Lina Faraj",    "department": "Design",      "role": "USER"},
    {"email": "omar.said@faceattend.com",     "full_name": "Omar Said",     "department": "Operations",  "role": "USER"},
    {"email": "mei.zhang@faceattend.com",     "full_name": "Mei Zhang",     "department": "Engineering", "role": "USER"},
    {"email": "karim.hassan@faceattend.com",  "full_name": "Karim Hassan",  "department": "Finance",     "role": "USER"},
]

# Custom schedule overrides (others use 09:00–14:00 default)
CUSTOM_SCHEDULES = {
    "sarah.chen@faceattend.com":  {"start_time": time(8, 0),  "end_time": None},
    "james.holt@faceattend.com":  {"start_time": None,        "end_time": time(16, 0)},
    "omar.said@faceattend.com":   {"start_time": time(10, 0), "end_time": time(15, 0)},
}

# Per-employee behaviour bias: (present_weight, late_weight, absent_weight)
# Weights are relative – higher = more likely.
BEHAVIOUR = {
    "Sarah Chen":    (80, 15, 5),   # very reliable, early starter
    "Aisha Rahman":  (70, 20, 10),
    "Marcus Webb":   (65, 20, 15),
    "David Okonkwo": (60, 25, 15),
    "Elena Volkov":  (75, 15, 10),
    "Priya Nair":    (85, 10, 5),
    "James Holt":    (55, 25, 20),  # unreliable
    "Tom Bradley":   (60, 20, 20),
    "Lina Faraj":    (80, 15, 5),
    "Omar Said":     (50, 30, 20),  # shifted schedule, often late
    "Mei Zhang":     (90, 8,  2),   # almost never absent
    "Karim Hassan":  (70, 20, 10),
}


def rand_encoding() -> str:
    return json.dumps([random.gauss(0, 0.1) for _ in range(128)])


def working_days_in_range(start: date, end: date):
    """Return Mon–Fri dates between start and end inclusive."""
    d = start
    days = []
    while d <= end:
        if d.weekday() < 5:
            days.append(d)
        d += timedelta(days=1)
    return days


def pick_status(name: str, rng: random.Random) -> str:
    p, l, a = BEHAVIOUR.get(name, (70, 20, 10))
    return rng.choices(["PRESENT", "LATE", "ABSENT"], weights=[p, l, a])[0]


def checkin_time(status: str, effective_start: time, rng: random.Random) -> time:
    if status == "PRESENT":
        # 5–40 min before start (early) or 0–5 min after (right on time)
        delta = rng.randint(-40, 5)
    else:  # LATE
        # 10–90 min after start
        delta = rng.randint(10, 90)
    total_minutes = effective_start.hour * 60 + effective_start.minute + delta
    total_minutes = max(6 * 60, min(12 * 60, total_minutes))  # clamp 06:00–12:00
    return time(total_minutes // 60, total_minutes % 60)


def checkout_time(effective_end: time, rng: random.Random) -> time:
    # Leave 0–45 min after scheduled end
    delta = rng.randint(0, 45)
    total_minutes = effective_end.hour * 60 + effective_end.minute + delta
    total_minutes = min(20 * 60, total_minutes)  # cap at 20:00
    return time(total_minutes // 60, total_minutes % 60)


# ──────────────────────────────────────────────────────────────────
async def main():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with async_session_factory() as db:
        today = date.today()

        # ── Ensure admin exists ──────────────────────────────────
        admin = (await db.execute(select(User).where(User.email == "admin@faceattend.com"))).scalar_one_or_none()
        if not admin:
            admin = User(
                email="admin@faceattend.com", full_name="Rania Mansour",
                hashed_password=get_password_hash("Admin@1234!"),
                role="ADMIN", department="HR", is_active=True,
            )
            db.add(admin); await db.flush()
            print("Created admin")

        # ── Ensure employees exist ───────────────────────────────
        user_map: dict[str, User] = {}
        for emp in EMPLOYEES:
            u = (await db.execute(select(User).where(User.email == emp["email"]))).scalar_one_or_none()
            if not u:
                u = User(email=emp["email"], full_name=emp["full_name"],
                         hashed_password=get_password_hash("Employee@1234!"),
                         role=emp["role"], department=emp["department"], is_active=True)
                db.add(u); await db.flush()
                print(f"  Created: {emp['full_name']}")
            user_map[emp["email"]] = u

        # ── Custom schedules ─────────────────────────────────────
        sched_map: dict[str, tuple[time, time]] = {}  # user_id → (effective_start, effective_end)
        for email, sched in CUSTOM_SCHEDULES.items():
            u = user_map.get(email)
            if not u: continue
            ws = (await db.execute(select(WorkSchedule).where(WorkSchedule.user_id == u.id))).scalar_one_or_none()
            if not ws:
                ws = WorkSchedule(user_id=u.id, start_time=sched["start_time"], end_time=sched["end_time"])
                db.add(ws)
            sched_map[u.id] = (
                sched["start_time"] or DEFAULT_START_TIME,
                sched["end_time"]   or DEFAULT_END_TIME,
            )
        for u in user_map.values():
            if u.id not in sched_map:
                sched_map[u.id] = (DEFAULT_START_TIME, DEFAULT_END_TIME)

        # ── Wipe and re-seed attendance (3 months) ───────────────
        all_user_ids = [u.id for u in user_map.values()]
        await db.execute(delete(Attendance).where(Attendance.user_id.in_(all_user_ids)))
        await db.flush()
        print("Cleared old attendance records")

        # April 1 → today
        start_date = date(today.year, 4, 1)
        work_days = working_days_in_range(start_date, today)
        print(f"Seeding {len(work_days)} working days × {len(user_map)} employees …")

        rng = random.Random(42)  # deterministic seed for reproducibility
        created = 0

        for day in work_days:
            is_today = (day == today)
            for email, u in user_map.items():
                eff_start, eff_end = sched_map[u.id]
                status = pick_status(u.full_name, rng)

                # Today: keep some employees absent for the "needs check-in" UX demo
                if is_today and u.full_name in ("Omar Said", "Mei Zhang", "Karim Hassan"):
                    status = "ABSENT"

                if status == "ABSENT":
                    rec = Attendance(user_id=u.id, date=day, status="ABSENT", recognized_by="MANUAL")
                    db.add(rec)
                    created += 1
                    continue

                ci_t = checkin_time(status, eff_start, rng)
                co_t = checkout_time(eff_end, rng) if not is_today else None

                ci_dt = datetime(day.year, day.month, day.day, ci_t.hour, ci_t.minute, tzinfo=timezone.utc)
                co_dt = (datetime(day.year, day.month, day.day, co_t.hour, co_t.minute, tzinfo=timezone.utc)
                         if co_t else None)
                rec = Attendance(
                    user_id=u.id, date=day,
                    check_in=ci_dt, check_out=co_dt,
                    status=status, recognized_by="FACE",
                )
                db.add(rec)
                created += 1

        print(f"Inserted {created} attendance records")

        # ── Face encodings: 2 per employee ──────────────────────
        for u in user_map.values():
            existing = (await db.execute(select(FaceEncoding).where(FaceEncoding.user_id == u.id))).scalars().all()
            needed = 2 - len(existing)
            for _ in range(max(0, needed)):
                db.add(FaceEncoding(user_id=u.id, encoding=rand_encoding(), image_path=None))

        # ── Wipe and re-seed justifications ─────────────────────
        await db.execute(delete(Justification).where(Justification.user_id.in_(all_user_ids)))
        await db.flush()

        justifications = [
            # PENDING – leave
            dict(email="aisha.rahman@faceattend.com",  type="LEAVE",          status="PENDING",
                 reason="Annual leave – family trip to Marrakech",
                 date_from=today + timedelta(days=3), date_to=today + timedelta(days=4),
                 signature="Aisha Rahman"),
            # PENDING – sick
            dict(email="tom.bradley@faceattend.com",   type="JUSTIFICATION",  status="PENDING",
                 reason="Sick leave – doctor's certificate attached",
                 date_from=today - timedelta(days=3), date_to=today - timedelta(days=2),
                 signature="Tom Bradley"),
            # PENDING – transport
            dict(email="david.okonkwo@faceattend.com", type="JUSTIFICATION",  status="PENDING",
                 reason="Absence – transport strike, public transit not operational",
                 date_from=today - timedelta(days=1), date_to=today - timedelta(days=1),
                 signature="David Okonkwo"),
            # APPROVED – past leave
            dict(email="elena.volkov@faceattend.com",  type="LEAVE",          status="APPROVED",
                 reason="Annual leave – personal",
                 date_from=today - timedelta(days=14), date_to=today - timedelta(days=12),
                 signature="Elena Volkov",
                 reviewed_by=admin.id,
                 reviewed_at=datetime(today.year, today.month, today.day, 9, 0, tzinfo=timezone.utc) - timedelta(days=13)),
            # APPROVED – conference
            dict(email="priya.nair@faceattend.com",    type="LEAVE",          status="APPROVED",
                 reason="Tech conference – React Summit Amsterdam",
                 date_from=today - timedelta(days=21), date_to=today - timedelta(days=20),
                 signature="Priya Nair",
                 reviewed_by=admin.id,
                 reviewed_at=datetime(today.year, today.month, today.day, 10, 0, tzinfo=timezone.utc) - timedelta(days=22)),
            # DENIED – vague reason
            dict(email="marcus.webb@faceattend.com",   type="JUSTIFICATION",  status="DENIED",
                 reason="Could not come in",
                 date_from=today - timedelta(days=7), date_to=today - timedelta(days=7),
                 signature="Marcus Webb",
                 reviewed_by=admin.id,
                 reviewed_at=datetime(today.year, today.month, today.day, 8, 30, tzinfo=timezone.utc) - timedelta(days=6)),
            # DENIED – duplicate
            dict(email="james.holt@faceattend.com",    type="LEAVE",          status="DENIED",
                 reason="Vacation (no prior approval)",
                 date_from=today - timedelta(days=5), date_to=today - timedelta(days=4),
                 signature="James Holt",
                 reviewed_by=admin.id,
                 reviewed_at=datetime(today.year, today.month, today.day, 14, 0, tzinfo=timezone.utc) - timedelta(days=5)),
            # PENDING – medical
            dict(email="lina.faraj@faceattend.com",    type="JUSTIFICATION",  status="PENDING",
                 reason="Medical appointment – specialist follow-up",
                 date_from=today - timedelta(days=2), date_to=today - timedelta(days=2),
                 signature="Lina Faraj"),
            # APPROVED – training
            dict(email="karim.hassan@faceattend.com",  type="LEAVE",          status="APPROVED",
                 reason="External training – Advanced Excel & Power BI",
                 date_from=today - timedelta(days=10), date_to=today - timedelta(days=9),
                 signature="Karim Hassan",
                 reviewed_by=admin.id,
                 reviewed_at=datetime(today.year, today.month, today.day, 9, 0, tzinfo=timezone.utc) - timedelta(days=9)),
        ]

        for jd in justifications:
            u = user_map.get(jd["email"])
            if not u: continue
            j = Justification(
                user_id=u.id,
                type=jd["type"],
                reason=jd["reason"],
                date_from=jd["date_from"],
                date_to=jd["date_to"],
                signature=jd["signature"],
                status=jd["status"],
                reviewed_by=jd.get("reviewed_by"),
                reviewed_at=jd.get("reviewed_at"),
            )
            db.add(j)

        await db.commit()
        print(f"Inserted {len(justifications)} justifications")
        print("\n=== Seed complete! ===")
        print(f"  Working days seeded: {len(work_days)} ({start_date} → {today})")
        print(f"  Attendance records:  {created}")
        print(f"  Justifications:      {len(justifications)} (PENDING:{sum(1 for j in justifications if j['status']=='PENDING')}, APPROVED:{sum(1 for j in justifications if j['status']=='APPROVED')}, DENIED:{sum(1 for j in justifications if j['status']=='DENIED')})")

if __name__ == "__main__":
    asyncio.run(main())
