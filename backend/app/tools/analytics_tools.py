"""Workforce-analytics tools exposed to the LLM.

These let the Copilot answer structured workforce questions ("what is our
current headcount?", "which business unit has the highest regrettable
attrition?", "what countries are below approved staffing?") by calling backend
functions, rather than by retrieving policy text. The model auto-routes: RAG
context and these tools are both offered on every turn, and the model decides
whether a question is answered from policy passages or from a tool call.

RBAC: high-level headcount metrics are available to everyone. Financial
(budget) and detailed attrition breakdowns are gated to hr_admin, enforced
server-side in the executor — the model is never trusted to decide access, and
gated tools aren't even advertised to non-admin sessions.
"""
import json
from dataclasses import dataclass

from ..analytics import queries
from ..auth.session import SessionContext
from ..llm.base import ToolCall, ToolSpec

GET_HEADCOUNT_METRICS = ToolSpec(
    name="get_headcount_metrics",
    description=(
        "Get the workforce headcount summary: current, starting, board-approved, budgeted, "
        "and projected headcount, plus attainment vs approved. Use for questions about how "
        "many people we have, approved vs actual, or projected year-end headcount."
    ),
    parameters={"type": "object", "properties": {}, "required": []},
)

GET_HEADCOUNT_BREAKDOWN = ToolSpec(
    name="get_headcount_breakdown",
    description=(
        "Break down current headcount by a dimension. Use for 'headcount by country / "
        "location / grade / business unit / category (FTE vs EOR)'."
    ),
    parameters={
        "type": "object",
        "properties": {
            "dimension": {
                "type": "string",
                "enum": ["country", "location", "grade", "business_unit", "category"],
            }
        },
        "required": ["dimension"],
    },
)

GET_HIRING_PIPELINE = ToolSpec(
    name="get_hiring_pipeline",
    description=(
        "Get the current hiring pipeline by stage (Screening, Interview, Executive Review, "
        "Offer, Pending Start) and total candidates in flight."
    ),
    parameters={"type": "object", "properties": {}, "required": []},
)

GET_OPEN_ROLES = ToolSpec(
    name="get_open_roles",
    description=(
        "Get open requisitions: total, posted vs not-posted, backfill vs new headcount, and a "
        "breakdown by business unit."
    ),
    parameters={"type": "object", "properties": {}, "required": []},
)

GET_STAFFING_GAPS = ToolSpec(
    name="get_staffing_gaps",
    description=(
        "List the countries and business units currently BELOW their approved headcount, "
        "ranked by the size of the gap. Use for 'what is below approved staffing / where are "
        "we understaffed'."
    ),
    parameters={"type": "object", "properties": {}, "required": []},
)

# --- hr_admin-gated tools (financial + detailed attrition) ---

GET_ATTRITION_ANALYSIS = ToolSpec(
    name="get_attrition_analysis",
    description=(
        "HR-admin only. Get the turnover/attrition breakdown: voluntary vs involuntary, "
        "regrettable vs non-regrettable, annualized attrition rate, and per-business-unit "
        "detail. Use for 'which business unit has the highest regrettable attrition' and "
        "similar. Optionally sort business units by a measure."
    ),
    parameters={
        "type": "object",
        "properties": {
            "sort_by": {
                "type": "string",
                "enum": ["regrettable", "non_regrettable", "voluntary", "involuntary", "attrition_pct"],
                "description": "Measure to rank business units by (default regrettable).",
            }
        },
        "required": [],
    },
)

GET_BUDGET_UTILIZATION = ToolSpec(
    name="get_budget_utilization",
    description=(
        "HR-admin only. Get the workforce budget picture: original + additional budget, "
        "committed spend, utilization %, and average fully-loaded cost per FTE/EOR."
    ),
    parameters={"type": "object", "properties": {}, "required": []},
)

GET_HIRING_FORECAST = ToolSpec(
    name="get_hiring_forecast",
    description=(
        "HR-admin only. Get the quarterly hiring forecast: planned hires, projected headcount, "
        "and budget-normalized cost per quarter."
    ),
    parameters={"type": "object", "properties": {}, "required": []},
)

_PUBLIC_TOOLS = [
    GET_HEADCOUNT_METRICS,
    GET_HEADCOUNT_BREAKDOWN,
    GET_HIRING_PIPELINE,
    GET_OPEN_ROLES,
    GET_STAFFING_GAPS,
]

_HR_ADMIN_TOOLS = [
    GET_ATTRITION_ANALYSIS,
    GET_BUDGET_UTILIZATION,
    GET_HIRING_FORECAST,
]

_HR_ADMIN_TOOL_NAMES = {t.name for t in _HR_ADMIN_TOOLS}
TOOL_NAMES = {t.name for t in _PUBLIC_TOOLS + _HR_ADMIN_TOOLS}


@dataclass
class ToolExecutionResult:
    output: str
    is_error: bool = False


def available_tools(session: SessionContext) -> list[ToolSpec]:
    tools = list(_PUBLIC_TOOLS)
    if session.is_hr_admin:
        tools += _HR_ADMIN_TOOLS
    return tools


def execute_tool(tool_call: ToolCall, session: SessionContext) -> ToolExecutionResult:
    name = tool_call.name

    # Server-side RBAC: gated tools are refused for non-admins regardless of
    # what the model emitted or whether the tool was advertised this session.
    if name in _HR_ADMIN_TOOL_NAMES and not session.is_hr_admin:
        return ToolExecutionResult(
            output=f"Not authorized: {name} requires the hr_admin role.", is_error=True
        )

    try:
        if name == "get_headcount_metrics":
            return ToolExecutionResult(output=json.dumps(queries.headcount_summary()))
        if name == "get_headcount_breakdown":
            dim = tool_call.arguments["dimension"]
            return ToolExecutionResult(output=json.dumps(queries.headcount_by(dim)))
        if name == "get_hiring_pipeline":
            return ToolExecutionResult(output=json.dumps(queries.hiring_pipeline()))
        if name == "get_open_roles":
            return ToolExecutionResult(output=json.dumps(queries.open_roles()))
        if name == "get_staffing_gaps":
            # LLM tools operate at whole-org scope.
            return ToolExecutionResult(output=json.dumps(queries.staffing_gaps(queries.teams())))
        if name == "get_attrition_analysis":
            sort_by = tool_call.arguments.get("sort_by", "regrettable")
            return ToolExecutionResult(
                output=json.dumps(
                    {
                        "summary": queries.attrition_breakdown(),
                        "by_business_unit_ranked": queries.attrition_by_business_unit(sort_by),
                    }
                )
            )
        if name == "get_budget_utilization":
            return ToolExecutionResult(output=json.dumps(queries.budget_summary()))
        if name == "get_hiring_forecast":
            return ToolExecutionResult(output=json.dumps(queries.hiring_forecast()))

        return ToolExecutionResult(output=f"Unknown analytics tool: {name}", is_error=True)

    except (KeyError, ValueError) as e:
        return ToolExecutionResult(output=f"Invalid tool arguments: {e}", is_error=True)
