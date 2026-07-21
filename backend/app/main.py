"""FastAPI entrypoint.

Request flow for POST /chat:

    guardrail pre-filter (before any LLM call)
      -> RBAC-filtered retrieval (metadata filter at query time, not a prompt instruction)
      -> single LLM call with both retrieved context and leave tools available
      -> if the model calls a tool: server-side-authorized execution, then a
         second LLM call to produce the final natural-language answer
      -> audit log write (always, regardless of path taken)
"""
# Sync-fork demo: harmless no-op comment (safe to remove).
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
from .analytics import org as org_hierarchy
from .analytics import requisitions
from .auth import governance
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


AI_DISABLED_MESSAGE = (
    "The AI Assistant isn't enabled in this deployment. The analytics platform — dashboards, "
    "governance, and audit — is fully functional. The assistant is an optional capability that "
    "activates when a model provider is configured (see the Architecture and roadmap)."
)


def _ai_enabled() -> bool:
    """The AI assistant requires a model provider key. On slim/serverless
    deployments it's intentionally disabled so the analytics platform still runs
    with a minimal dependency footprint."""
    return bool(os.environ.get("OPENAI_API_KEY") or os.environ.get("ANTHROPIC_API_KEY"))


@app.post("/api/chat", response_model=ChatResponse)
def chat(req: ChatRequest):
    try:
        session = SessionContext(employee_id=req.employee_id, role=req.role)
    except InvalidSessionError as e:
        raise HTTPException(status_code=400, detail=str(e))

    provider_name = os.environ.get("LLM_PROVIDER", "openai")

    # 1. Guardrails run BEFORE any LLM call — a match never reaches the model.
    guardrail_result = prefilter.check(req.message)
    if guardrail_result.triggered:
        audit_db.log_interaction(
            audit_db.AuditEntry(
                employee_id=session.employee_id,
                role=session.role,
                question=req.message,
                answer=guardrail_result.message,
                provider=provider_name,
                escalated=True,
                guardrail_category=guardrail_result.category,
            )
        )
        return ChatResponse(
            answer=guardrail_result.message,
            escalated=True,
            provider=provider_name,
        )

    # AI disabled (no provider key / slim deployment): degrade gracefully rather
    # than importing the model/vector-store stack or erroring.
    if not _ai_enabled():
        return ChatResponse(answer=AI_DISABLED_MESSAGE, provider="unconfigured")

    # Provider + retrieval stack are imported/constructed only once we know the
    # assistant is enabled, so the analytics deployment needn't ship them.
    provider = get_chat_provider()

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
    # Report configuration from the environment without constructing a client,
    # so this works on deployments where the AI stack isn't installed.
    return {
        "status": "ok",
        "provider": os.environ.get("LLM_PROVIDER", "openai"),
        "ai_enabled": _ai_enabled(),
    }


@app.get("/api/employees")
def list_employees():
    """Non-sensitive directory for the frontend's role selector — no balances
    or history, just enough to simulate picking a logged-in identity."""
    return [
        {"employee_id": e["employee_id"], "name": e["name"], "role": e["role"]}
        for e in hrms.list_employees()
    ]


# --- Workforce Intelligence dashboard APIs ---------------------------------
# Analytics-first platform surface. Governance (which sensitive sections are
# returned, and the data scope a role is restricted to) is decided server-side
# in app/auth/governance.py — the UI only reflects the config the server hands
# back. A manager cannot reach another business unit's data by editing the
# client, and non-privileged roles never receive sensitive sections at all.


def _session(employee_id: str, role: str) -> SessionContext:
    try:
        return SessionContext.create(employee_id, role)
    except InvalidSessionError as e:
        raise HTTPException(status_code=400, detail=str(e))


def _scoped_and_filtered(session, perms, country, business_unit, team):
    """Apply the role's data scope first (server-authoritative), then the user's
    drill/cross-filter selection *within* that scope. A scoped role's
    business_unit is forced to its own — a mismatching request is ignored."""
    all_rows = analytics_queries.teams()
    if perms.scope_business_unit:
        scope_rows = analytics_queries.filter_teams(all_rows, business_unit=perms.scope_business_unit)
        business_unit = perms.scope_business_unit  # server wins over request
    else:
        scope_rows = all_rows
    filtered = analytics_queries.filter_teams(
        scope_rows, country=country, business_unit=business_unit, team=team
    )
    applied = {k: v for k, v in {"country": country, "business_unit": business_unit, "team": team}.items() if v}
    org_hc = analytics_queries.aggregate(all_rows)["headcount"] or 1
    share = analytics_queries.aggregate(filtered)["headcount"] / org_hc
    return scope_rows, filtered, applied, share


def _filter_options(scope_rows: list[dict]) -> dict:
    return {
        "country": sorted({r["country"] for r in scope_rows}),
        "business_unit": sorted({r["business_unit"] for r in scope_rows}),
        "team": sorted({r["team"] for r in scope_rows}),
    }


def _perms_dict(perms) -> dict:
    return {
        "financials": perms.can_view_financials,
        "attrition": perms.can_view_attrition,
        "forecast": perms.can_view_forecast,
        "pipeline": perms.can_view_pipeline,
        "health": perms.can_view_health,
        "recommendations": perms.can_view_recommendations,
        "report_audit": perms.can_view_report_audit,
    }


@app.get("/api/dashboard/config")
def dashboard_config(employee_id: str, role: str):
    """Role-specific dashboard configuration: persona, which sections this role
    may see, its data scope, drill-down dimensions, and the filter options
    available within scope. The frontend renders from this — it does not decide
    access itself."""
    session = _session(employee_id, role)
    perms = governance.for_session(session)
    scope_rows, *_ = _scoped_and_filtered(session, perms, None, None, None)
    return {
        "persona": perms.persona,
        "role": session.role,
        "scope_business_unit": perms.scope_business_unit,
        "permissions": _perms_dict(perms),
        "drilldown_dims": perms.drilldown_dims,
        "filter_options": _filter_options(scope_rows),
        "current_period": analytics_queries.load().get("current_period"),
        "previous_period": analytics_queries.load().get("previous_period"),
    }


@app.get("/api/dashboard/summary")
def dashboard_summary(
    employee_id: str,
    role: str,
    country: str | None = None,
    business_unit: str | None = None,
    team: str | None = None,
):
    """Everything the dashboard needs in one round-trip. Cross-filter/drill
    selection is applied within the role's governed scope; sensitive sections
    (financials, attrition, forecast) are omitted unless the role is permitted.
    Every access is written to the report-access audit."""
    session = _session(employee_id, role)
    perms = governance.for_session(session)
    scope_rows, filtered, applied, share = _scoped_and_filtered(
        session, perms, country, business_unit, team
    )

    # KPI cards: drop sensitive metric values the role may not see, so nothing
    # sensitive is even present in the payload (not merely hidden client-side).
    kpis = analytics_queries.kpis_with_variance(filtered)
    if not perms.can_view_attrition:
        kpis.pop("annualized_attrition_pct", None)
    if not perms.can_view_financials:
        kpis.pop("budget_utilization_pct", None)

    data: dict = {
        "persona": perms.persona,
        "applied_filters": applied,
        "kpis": kpis,
        "headcount_trend": [
            {"month": p["month"], "headcount": round(p["headcount"] * share)}
            for p in analytics_queries.headcount_trend()
        ],
        "monthly_series": [
            {
                "month": m["month"],
                "headcount": round(m["headcount"] * share),
                "hires": round(m["hires"] * share),
                "open_positions": round(m["open_positions"] * share),
            }
            for m in analytics_queries.monthly_series()
        ],
        "by_country": analytics_queries.breakdown(filtered, "country"),
        "by_business_unit": analytics_queries.breakdown(filtered, "business_unit"),
        "by_team": analytics_queries.breakdown(filtered, "team"),
        "by_grade": analytics_queries.grade_distribution(analytics_queries.aggregate(filtered)["headcount"]),
        "by_category": analytics_queries.category_split(analytics_queries.aggregate(filtered)["headcount"]),
        "staffing_gaps": analytics_queries.staffing_gaps(filtered),
        "period_snapshots": analytics_queries.period_snapshots(),
        "permissions": _perms_dict(perms),
    }

    if perms.can_view_pipeline:
        data["hiring_pipeline"] = analytics_queries.hiring_pipeline(scale_share=share)
    if perms.can_view_health:
        data["workforce_health"] = analytics_queries.workforce_health(filtered)
    if perms.can_view_recommendations:
        data["recommendations"] = analytics_queries.recommendations(filtered)
    if perms.can_view_attrition:
        data["attrition"] = {
            "summary": analytics_queries.aggregate(filtered),
            "by_business_unit": analytics_queries.breakdown(filtered, "business_unit"),
        }
    if perms.can_view_financials:
        data["budget"] = analytics_queries.budget_summary()
    if perms.can_view_forecast:
        data["hiring_forecast"] = analytics_queries.hiring_forecast()

    sensitive = perms.can_view_financials or perms.can_view_attrition or perms.can_view_forecast
    audit_db.log_report_access(
        audit_db.ReportAccessEntry(
            employee_id=session.employee_id,
            role=session.role,
            report="dashboard.summary",
            scope=perms.scope_business_unit,
            filters=applied,
            sensitive=sensitive,
        )
    )
    return data


@app.get("/api/metric/explain")
def metric_explain(
    employee_id: str,
    role: str,
    metric: str,
    country: str | None = None,
    business_unit: str | None = None,
    team: str | None = None,
):
    """'Explain this metric' side-panel: definition, formula, inputs,
    contributing factors, and period comparison — computed on the same scoped &
    filtered data the charts show. Sensitive metrics require the same
    permissions as their dashboard sections."""
    session = _session(employee_id, role)
    perms = governance.for_session(session)
    _scope, filtered, applied, _share = _scoped_and_filtered(
        session, perms, country, business_unit, team
    )

    gated = {
        "budget_utilization_pct": perms.can_view_financials,
        "annualized_attrition_pct": perms.can_view_attrition,
    }
    if metric in gated and not gated[metric]:
        raise HTTPException(status_code=403, detail=f"Metric '{metric}' is not permitted for this role.")

    try:
        payload = analytics_queries.explain_metric(metric, filtered)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    audit_db.log_report_access(
        audit_db.ReportAccessEntry(
            employee_id=session.employee_id,
            role=session.role,
            report=f"metric.explain:{metric}",
            scope=perms.scope_business_unit,
            filters=applied,
            sensitive=metric in gated,
        )
    )
    return payload


@app.get("/api/report-access")
def report_access_log(employee_id: str, role: str, limit: int = 200):
    """Governance view: who accessed which reports, at what scope and filters.
    Restricted to roles with report-audit permission (executive/hr/hr_admin)."""
    session = _session(employee_id, role)
    perms = governance.for_session(session)
    if not perms.can_view_report_audit:
        raise HTTPException(status_code=403, detail="Report-access audit requires an executive or HR role.")
    return audit_db.list_report_access(limit=limit)


@app.get("/api/notifications")
def notifications(employee_id: str, role: str):
    """Role-scoped vacancy alerts. Senior roles (Executive/HR) receive org-wide
    open-requisition alerts; a Manager receives only vacancies within their own
    business unit; regular employees receive none. Enforced server-side — an
    ineligible role never receives the vacancy list."""
    session = _session(employee_id, role)
    perms = governance.for_session(session)
    result = requisitions.vacancy_notifications(perms)
    audit_db.log_report_access(
        audit_db.ReportAccessEntry(
            employee_id=session.employee_id,
            role=session.role,
            report="vacancy.notifications",
            scope=perms.scope_business_unit,
            filters={},
            sensitive=False,
        )
    )
    return result


@app.get("/api/hierarchy")
def hierarchy(employee_id: str, role: str):
    """Employee reporting hierarchy (org tree) for the 'Select Hierarchy' filter.
    Executive/HR receive the full tree; a Manager receives only their own
    business-unit branch; employees are not eligible. Each node carries a scope
    the frontend applies as the dashboard filter."""
    session = _session(employee_id, role)
    perms = governance.for_session(session)
    tree = org_hierarchy.build_tree(perms)
    return {"eligible": tree is not None, "root": tree}


@app.get("/api/policies")
def list_policies(employee_id: str, role: str):
    """List the policy documents visible to this role (drives the Policies
    page). Restricted docs are omitted for non-privileged roles — the same
    visibility rule the RAG retriever applies."""
    session = _session(employee_id, role)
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
        if visibility != "all" and not session.is_hr:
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
# Skipped when the build dir is absent (e.g. serverless deployments where the
# frontend is served separately as static assets) so app import never fails.
if not os.environ.get("VERCEL") and os.path.isdir(FRONTEND_DIR):
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
