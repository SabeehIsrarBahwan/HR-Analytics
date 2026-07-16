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
from .analytics import queries as analytics_queries
from .rag import retriever
from .tools import hrms
from .tools import registry as tool_registry

_FRONTEND_ROOT = os.path.join(os.path.dirname(__file__), "..", "..", "frontend")
# Serve the built React app (frontend/dist) in production; fall back to the
# frontend source dir if it hasn't been built yet (so `uvicorn` still starts
# and the /api works even before `npm run build`).
_DIST_DIR = os.path.join(_FRONTEND_ROOT, "dist")
FRONTEND_DIR = os.environ.get(
    "FRONTEND_DIR", _DIST_DIR if os.path.isdir(_DIST_DIR) else _FRONTEND_ROOT
)

app = FastAPI(title="Helixa HR Operations Copilot")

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
        "You are the Helixa Biosciences HR Operations Copilot, serving employees and HR "
        "admins. You answer two kinds of questions and must route between them yourself:\n\n"
        "1. HR POLICY questions (leave, benefits, code of conduct, WFH, holidays). Answer "
        "these using ONLY the policy context provided below — do not use outside knowledge "
        "and do not guess at figures not present in the context. Cite the source document "
        "name (e.g. 'per the Leave Policy...'). If the context doesn't answer it, say so and "
        "suggest contacting HR.\n\n"
        "2. WORKFORCE ANALYTICS questions (headcount, staffing gaps, hiring pipeline, open "
        "roles, attrition, budget, forecast). Answer these by calling the appropriate "
        "analytics tool — never invent numbers. Summarize the tool result clearly and, when "
        "useful, call out the single most relevant figure (e.g. the top business unit).\n\n"
        "You also have self-service tools to check the requesting employee's OWN leave "
        "balance or apply for leave. Use those only when the employee asks about their own "
        "leave, not for general policy questions.\n\n"
        "Decide per question whether it needs the policy context, an analytics tool, or a "
        "leave tool. Do not call a tool for a pure policy question, and do not answer an "
        "analytics question from the policy context.\n\n"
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

    # 3. Single call with both context and tools available; model decides
    #    whether to answer from policy context or call an analytics/leave tool.
    tools = tool_registry.available_tools(session)
    response = provider.chat(system=system_prompt, user_message=req.message, tools=tools)

    tool_used = None
    if response.tool_calls:
        tool_call = response.tool_calls[0]  # POC scope: handle one tool call per turn
        result = tool_registry.execute_tool(tool_call, session)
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


# --- Dashboard widget APIs -------------------------------------------------
# These power the executive dashboard. High-level headcount metrics are open to
# any authenticated role; financial (budget) and detailed attrition/forecast
# data are gated to hr_admin — the same RBAC boundary the analytics LLM tools
# enforce, applied here at the HTTP layer.

_HR_ADMIN_DASHBOARD_SECTIONS = {"budget", "attrition", "forecast"}


def _dashboard_session(employee_id: str, role: str) -> SessionContext:
    try:
        return SessionContext(employee_id=employee_id, role=role)
    except InvalidSessionError as e:
        raise HTTPException(status_code=400, detail=str(e))


def _require_admin_for(section: str, session: SessionContext):
    if section in _HR_ADMIN_DASHBOARD_SECTIONS and not session.is_hr_admin:
        raise HTTPException(
            status_code=403, detail=f"'{section}' dashboard data requires the hr_admin role."
        )


@app.get("/api/dashboard/summary")
def dashboard_summary(employee_id: str, role: str):
    """Everything the dashboard needs in one round-trip, filtered by role.
    hr_admin-only sections are omitted (not just hidden client-side) for
    non-admin sessions."""
    session = _dashboard_session(employee_id, role)
    data = {
        "kpis": analytics_queries.kpis(),
        "headcount_summary": analytics_queries.headcount_summary(),
        "headcount_trend": analytics_queries.headcount_trend(),
        "headcount_by_country": analytics_queries.headcount_by("country"),
        "headcount_by_grade": analytics_queries.headcount_by("grade"),
        "headcount_by_business_unit": analytics_queries.headcount_by("business_unit"),
        "headcount_by_category": analytics_queries.headcount_by("category"),
        "hiring_pipeline": analytics_queries.hiring_pipeline(),
        "open_roles": analytics_queries.open_roles(),
        "staffing_gaps": analytics_queries.staffing_gaps(),
    }
    if session.is_hr_admin:
        data["budget"] = analytics_queries.budget_summary()
        data["attrition"] = analytics_queries.attrition_breakdown()
        data["hiring_forecast"] = analytics_queries.hiring_forecast()
    data["is_hr_admin"] = session.is_hr_admin
    return data


@app.get("/api/dashboard/kpis")
def dashboard_kpis(employee_id: str, role: str):
    _dashboard_session(employee_id, role)
    return analytics_queries.kpis()


@app.get("/api/dashboard/attrition")
def dashboard_attrition(employee_id: str, role: str):
    session = _dashboard_session(employee_id, role)
    _require_admin_for("attrition", session)
    return {
        "summary": analytics_queries.attrition_breakdown(),
        "by_business_unit": analytics_queries.attrition_by_business_unit(),
    }


@app.get("/api/dashboard/budget")
def dashboard_budget(employee_id: str, role: str):
    session = _dashboard_session(employee_id, role)
    _require_admin_for("budget", session)
    return analytics_queries.budget_summary()


@app.get("/api/dashboard/forecast")
def dashboard_forecast(employee_id: str, role: str):
    session = _dashboard_session(employee_id, role)
    _require_admin_for("forecast", session)
    return analytics_queries.hiring_forecast()


@app.get("/api/policies")
def list_policies(employee_id: str, role: str):
    """List the policy documents visible to this role (drives the Policies
    page). Restricted docs are omitted for non-admins — the same visibility
    rule the RAG retriever applies."""
    session = _dashboard_session(employee_id, role)
    import glob

    policies_dir = os.path.join(os.path.dirname(__file__), "..", "data", "policies")
    out = []
    for path in sorted(glob.glob(os.path.join(policies_dir, "*.md"))):
        with open(path, "r", encoding="utf-8") as f:
            text = f.read()
        visibility = "all"
        for line in text.splitlines():
            if line.startswith("**Visibility:**"):
                visibility = line.split("**Visibility:**")[1].strip()
                break
        if visibility != "all" and not session.is_hr_admin:
            continue
        title = os.path.basename(path).replace(".md", "").replace("_", " ").title()
        out.append(
            {
                "filename": os.path.basename(path),
                "title": title,
                "visibility": visibility,
                "content": text,
            }
        )
    return out


# Serve the static frontend last, so it doesn't shadow the /api/* routes above.
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
