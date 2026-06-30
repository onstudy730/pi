from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class ClasseCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    description: Optional[str] = None
    teacher_id: Optional[str] = None


class ClasseUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    description: Optional[str] = None
    teacher_id: Optional[str] = None


class ClasseResponse(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    teacher_id: Optional[str] = None
    teacher_name: Optional[str] = None
    student_count: Optional[int] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PaginatedClasseResponse(BaseModel):
    items: List[ClasseResponse]
    total: int
    page: int
    limit: int
