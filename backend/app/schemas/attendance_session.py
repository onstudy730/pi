from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class SessionCreateRequest(BaseModel):
    class_id: str
    teacher_lat: Optional[float] = None
    teacher_lng: Optional[float] = None


class SessionResponse(BaseModel):
    id: str
    class_id: str
    class_name: Optional[str] = None
    teacher_id: str
    teacher_name: Optional[str] = None
    date: date
    start_time: datetime
    teacher_lat: Optional[float] = None
    teacher_lng: Optional[float] = None
    is_active: bool

    class Config:
        from_attributes = True


class StudentCheckInRequest(BaseModel):
    session_id: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class LocationComparisonResponse(BaseModel):
    within_range: bool
    distance_meters: Optional[float] = None
    max_distance_meters: float = 100
