from datetime import time
from typing import Optional

from pydantic import BaseModel


class ScheduleResponse(BaseModel):
    user_id: str
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    effective_start: time
    effective_end: time

    model_config = {"from_attributes": True}


class ScheduleUpdateRequest(BaseModel):
    start_time: Optional[time] = None
    end_time: Optional[time] = None
