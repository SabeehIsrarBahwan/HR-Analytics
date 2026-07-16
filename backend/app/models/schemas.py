from pydantic import BaseModel


class ChatRequest(BaseModel):
    message: str
    employee_id: str
    role: str  # "employee" | "hr_admin" — simulates an authenticated session; see app/auth/session.py


class ChatResponse(BaseModel):
    answer: str
    sources: list[str] = []
    confidence: str | None = None
    escalated: bool = False
    tool_used: str | None = None
    provider: str
