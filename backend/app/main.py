"""FastAPI entrypoint.

Request flow for POST /chat:

    guardrail pre-filter (before any LLM call)
      -> RBAC-filtered retrieval (metadata filter at query time, not a prompt instruction)
      -> single LLM call with both retrieved context and leave tools available
      -> if the model calls a tool: server-side-authorized execution, then a
         second LLM call to produce the final natural-language answer
      -> audit log write (always, regardless of path taken)
"""
import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .audit import db as audit_db
from .auth.session import InvalidSessionError, SessionContext
from .guardrails import prefilter
from .llm.factory import get_chat_provider
from .models.schemas import ChatRequest, ChatResponse
from .rag import retriever
from .tools import hrms, leave_tools

FRONTEND_DIR = os.environ.get(
    "FRONTEND_DIR", os.path.join(os.path.dirname(__file__), "..", "..", "frontend")
)

app = FastAPI(title="HR Chatbot POC")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def _startup():
    audit_db.init_db()


def _system_prompt(chunks: list[retriever.RetrievedChunk]) -> str:
    if chunks:
        context_block = "\n\n".join(
            f"[Source: {c.source}]\n{c.text}" for c in chunks
        )
    else:
        context_block = "(No relevant policy passages were retrieved for this question.)"

    return (
        "You are an HR policy assistant for employees and HR admins. Answer questions "
        "about leave, benefits, code of conduct, WFH, and holidays using ONLY the policy "
        "context provided below — do not use outside knowledge, and do not guess at figures "
        "not present in the context. If the context doesn't answer the question, say so "
        "plainly and suggest the employee contact HR.\n\n"
        "You also have tools to check the requesting employee's own leave balance or apply "
        "for leave. Use a tool when the employee is asking about THEIR OWN leave balance or "
        "wants to apply for leave — not for general policy questions.\n\n"
        "Cite the source document name in your answer when you use it (e.g. 'per the Leave "
        "Policy...').\n\n"
        f"--- POLICY CONTEXT ---\n{context_block}\n--- END POLICY CONTEXT ---"
    )


@app.post("/api/chat", response_model=ChatResponse)
def chat(req: ChatRequest):
    try:
        session = SessionContext(employee_id=req.employee_id, role=req.role)
    except InvalidSessionError as e:
        raise HTTPException(status_code=400, detail=str(e))

    provider = get_chat_provider()

    # 1. Guardrails run BEFORE any LLM call — a match never reaches the model.
    guardrail_result = prefilter.check(req.message)
    if guardrail_result.triggered:
        audit_db.log_interaction(
            audit_db.AuditEntry(
                employee_id=session.employee_id,
                role=session.role,
                question=req.message,
                answer=guardrail_result.message,
                provider=provider.name,
                escalated=True,
                guardrail_category=guardrail_result.category,
            )
        )
        return ChatResponse(
            answer=guardrail_result.message,
            escalated=True,
            provider=provider.name,
        )

    # 2. RBAC-filtered retrieval — restricted docs are never fetched for this role.
    chunks = retriever.retrieve(req.message, role=session.role)
    confidence = retriever.confidence_for(chunks)
    system_prompt = _system_prompt(chunks)

    # 3. Single call with both context and tools available; model decides.
    tools = leave_tools.available_tools(session)
    response = provider.chat(system=system_prompt, user_message=req.message, tools=tools)

    tool_used = None
    if response.tool_calls:
        tool_call = response.tool_calls[0]  # POC scope: handle one tool call per turn
        result = leave_tools.execute_tool(tool_call, session)
        response = provider.continue_with_tool_result(
            response.provider_state, tool_call.id, tool_call.name, result.output
        )
        tool_used = tool_call.name
        confidence = "low" if result.is_error else "high"
        sources: list[str] = []
    else:
        sources = list(dict.fromkeys(c.source for c in chunks))  # de-dup, keep order

    audit_db.log_interaction(
        audit_db.AuditEntry(
            employee_id=session.employee_id,
            role=session.role,
            question=req.message,
            answer=response.text,
            provider=provider.name,
            sources=sources,
            confidence=confidence,
            tool_used=tool_used,
        )
    )

    return ChatResponse(
        answer=response.text,
        sources=sources,
        confidence=confidence,
        tool_used=tool_used,
        provider=provider.name,
    )


@app.get("/api/audit")
def get_audit_log(employee_id: str, role: str, limit: int = 200):
    try:
        session = SessionContext(employee_id=employee_id, role=role)
    except InvalidSessionError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not session.is_hr_admin:
        raise HTTPException(status_code=403, detail="Audit log access requires the hr_admin role.")
    return audit_db.list_interactions(limit=limit)


@app.get("/api/health")
def health():
    return {"status": "ok", "provider": get_chat_provider().name}


@app.get("/api/employees")
def list_employees():
    """Non-sensitive directory for the frontend's role selector — no balances
    or history, just enough to simulate picking a logged-in identity."""
    return [
        {"employee_id": e["employee_id"], "name": e["name"], "role": e["role"]}
        for e in hrms.list_employees()
    ]


# Serve the static frontend last, so it doesn't shadow the /api/* routes above.
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
