"""Clinical consultation Q&A schemas."""

from datetime import datetime

from pydantic import BaseModel, Field


class ConsultQuestionRequest(BaseModel):
    question: str = Field(min_length=3, max_length=1500)


class ConsultMessageResponse(BaseModel):
    id: str
    role: str
    content: str
    citations: list[str]
    red_flag_detected: bool
    mode: str
    created_at: datetime
