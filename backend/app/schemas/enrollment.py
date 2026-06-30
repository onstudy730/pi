from typing import List, Optional

from pydantic import BaseModel


class EnrollmentCreateRequest(BaseModel):
    student_id: str
    class_id: str


class EnrollmentResponse(BaseModel):
    id: str
    class_id: str
    student_id: str
    student_name: Optional[str] = None
    student_email: Optional[str] = None

    class Config:
        from_attributes = True


class PaginatedEnrollmentResponse(BaseModel):
    items: List[EnrollmentResponse]
    total: int
    page: int
    limit: int


class ImportExcelResponse(BaseModel):
    total: int
    created: int
    skipped: int
    errors: List[str]
