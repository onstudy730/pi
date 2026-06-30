from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel


class JustificationCreateRequest(BaseModel):
    type: str = "JUSTIFICATION"
    reason: str
    date_from: date
    date_to: date
    signature: Optional[str] = None


class JustificationResponse(BaseModel):
    id: str
    user_id: str
    user_name: Optional[str] = None
    type: str
    reason: str
    date_from: date
    date_to: date
    proof_file_path: Optional[str] = None
    signature: Optional[str] = None
    status: str
    reviewed_by: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class JustificationReviewRequest(BaseModel):
    status: str  # APPROVED or DENIED
