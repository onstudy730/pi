"""FaceAttend API — FastAPI application entry point.

Initialises the FastAPI app with middleware, routers, and lifespan events.
"""

import logging
from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.core.config import settings
from app.core.security import get_password_hash
from app.database import Base, async_session_factory, engine
from app.models.user import User
from app.models import justification as _justification_model  # noqa: F401 — register model
from app.models import work_schedule as _work_schedule_model  # noqa: F401 — register model
from app.routers import attendance, auth, classes, dashboard, enrollments, face, justifications, schedule, sessions, users

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

DEMO_USERS = [
    {"email": "admin@faceattend.local", "full_name": "Admin Système", "password": "password", "role": "ADMIN"},
    {"email": "teacher@faceattend.local", "full_name": "Professeur Test", "password": "password", "role": "TEACHER"},
    {"email": "student@faceattend.local", "full_name": "Élève Test", "password": "password", "role": "USER"},
]


async def seed_demo_users() -> None:
    """Create demo users if they do not already exist."""
    async with async_session_factory() as session:
        for u in DEMO_USERS:
            result = await session.execute(select(User).where(User.email == u["email"]))
            if result.scalar_one_or_none() is None:
                user = User(
                    email=u["email"],
                    full_name=u["full_name"],
                    hashed_password=get_password_hash(u["password"]),
                    role=u["role"],
                    is_active=True,
                )
                session.add(user)
                logger.info("Created demo user: %s (%s)", u["email"], u["role"])
        await session.commit()


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Application lifespan handler.

    Creates database tables on startup if they do not exist,
    and seeds demo users.
    """
    logger.info("Starting FaceAttend API...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Database tables created/verified.")
    await seed_demo_users()
    yield
    await engine.dispose()
    logger.info("FaceAttend API shut down.")


app = FastAPI(
    title="FaceAttend API",
    description="Modèle de reconnaissance faciale dédié à la gestion du pointage et de la présence",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/v1/auth", tags=["Authentication"])
app.include_router(users.router, prefix="/api/v1/users", tags=["Users"])
app.include_router(face.router, prefix="/api/v1/face", tags=["Face Recognition"])
app.include_router(attendance.router, prefix="/api/v1/attendance", tags=["Attendance"])
app.include_router(dashboard.router, prefix="/api/v1/dashboard", tags=["Dashboard"])
app.include_router(classes.router, prefix="/api/v1/classes", tags=["Classes"])
app.include_router(enrollments.router, prefix="/api/v1/enrollments", tags=["Enrollments"])
app.include_router(sessions.router, prefix="/api/v1/sessions", tags=["Sessions"])
app.include_router(schedule.router, prefix="/api/v1/users", tags=["Schedule"])
app.include_router(justifications.router, prefix="/api/v1/justifications", tags=["Justifications"])


@app.get("/", tags=["Root"])
async def root() -> dict:
    """Root endpoint returning API information.

    Returns:
        dict: API name, version, and docs URL.
    """
    return {
        "name": "FaceAttend API",
        "version": "1.0.0",
        "docs": "/docs",
    }
