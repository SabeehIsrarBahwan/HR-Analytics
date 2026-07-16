"""Unified tool registry.

Aggregates the leave/self-service tools and the workforce-analytics tools into
a single list offered to the model, and dispatches an incoming tool call to the
right executor by name. This is what lets the Copilot auto-route within a single
turn: policy RAG context, leave tools, and analytics tools are all available at
once, and the model chooses.

RBAC is preserved end-to-end — each sub-module decides which tools to advertise
for a session and re-validates authorization server-side in its own executor.
"""
from dataclasses import dataclass

from ..auth.session import SessionContext
from ..llm.base import ToolCall, ToolSpec
from . import analytics_tools, leave_tools


@dataclass
class ToolExecutionResult:
    output: str
    is_error: bool = False


def available_tools(session: SessionContext) -> list[ToolSpec]:
    return leave_tools.available_tools(session) + analytics_tools.available_tools(session)


def execute_tool(tool_call: ToolCall, session: SessionContext) -> ToolExecutionResult:
    if tool_call.name in analytics_tools.TOOL_NAMES:
        result = analytics_tools.execute_tool(tool_call, session)
    else:
        result = leave_tools.execute_tool(tool_call, session)
    return ToolExecutionResult(output=result.output, is_error=result.is_error)


# Categorize a tool for the audit trail / UI badge ("analytics" vs "leave").
def tool_category(tool_name: str) -> str:
    return "analytics" if tool_name in analytics_tools.TOOL_NAMES else "leave"
