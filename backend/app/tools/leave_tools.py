"""Leave tools exposed to the LLM, and the server-side executor that
authorizes each call.

Two design choices do the actual security work here:

1. `get_leave_balance` and `apply_leave` don't have an `employee_id`
   parameter at all — the model has no argument to put someone else's ID
   into, even if a prompt tried to talk it into one. The executor always
   resolves the target employee from the authenticated SessionContext.

2. `lookup_employee_leave` (hr_admin only) *does* take an employee_id, but
   the executor re-checks `session.is_hr_admin` before honoring it — not
   whatever role the model claims, and not whether the tool merely appears
   in this session's tool list. A prompt-injected attempt to call this tool
   from an employee session is rejected server-side regardless of what the
   model output looks like.
"""
from dataclasses import dataclass

from ..auth.session import SessionContext
from ..llm.base import ToolCall, ToolSpec
from . import hrms

GET_LEAVE_BALANCE = ToolSpec(
    name="get_leave_balance",
    description="Get the current leave balance (casual, sick, earned) for the requesting employee.",
    parameters={"type": "object", "properties": {}, "required": []},
)

APPLY_LEAVE = ToolSpec(
    name="apply_leave",
    description=(
        "Apply for leave on behalf of the requesting employee. Call this when the employee "
        "explicitly asks to apply for or book leave, not just to check their balance."
    ),
    parameters={
        "type": "object",
        "properties": {
            "leave_type": {"type": "string", "enum": ["casual", "sick", "earned"]},
            "start_date": {"type": "string", "description": "YYYY-MM-DD"},
            "end_date": {"type": "string", "description": "YYYY-MM-DD"},
            "reason": {"type": "string", "description": "Short reason for the leave request"},
        },
        "required": ["leave_type", "start_date", "end_date", "reason"],
    },
)

LOOKUP_EMPLOYEE_LEAVE = ToolSpec(
    name="lookup_employee_leave",
    description=(
        "HR-admin only. Look up another employee's leave balance and history by employee_id. "
        "Never available to and never usable by employee-role sessions."
    ),
    parameters={
        "type": "object",
        "properties": {
            "employee_id": {"type": "string", "description": "The target employee's ID, e.g. E1001"},
        },
        "required": ["employee_id"],
    },
)


def available_tools(session: SessionContext) -> list[ToolSpec]:
    tools = [GET_LEAVE_BALANCE, APPLY_LEAVE]
    if session.is_hr_admin:
        tools.append(LOOKUP_EMPLOYEE_LEAVE)
    return tools


@dataclass
class ToolExecutionResult:
    output: str
    is_error: bool = False


def execute_tool(tool_call: ToolCall, session: SessionContext) -> ToolExecutionResult:
    try:
        if tool_call.name == "get_leave_balance":
            balance = hrms.get_leave_balance(session.employee_id)  # session identity, not model input
            return ToolExecutionResult(output=str(balance))

        if tool_call.name == "apply_leave":
            args = tool_call.arguments
            entry = hrms.apply_leave(
                employee_id=session.employee_id,  # session identity, not model input
                leave_type=args["leave_type"],
                start_date=args["start_date"],
                end_date=args["end_date"],
                reason=args.get("reason", ""),
            )
            return ToolExecutionResult(output=f"Leave applied: {entry}")

        if tool_call.name == "lookup_employee_leave":
            if not session.is_hr_admin:
                # Defense in depth: even if this tool were somehow invoked
                # from a non-admin session, the server refuses it outright.
                return ToolExecutionResult(
                    output="Not authorized: lookup_employee_leave requires the hr_admin role.",
                    is_error=True,
                )
            target_id = tool_call.arguments["employee_id"]
            balance = hrms.get_leave_balance(target_id)
            history = hrms.get_leave_history(target_id)
            return ToolExecutionResult(output=f"balance={balance} history={history}")

        return ToolExecutionResult(output=f"Unknown tool: {tool_call.name}", is_error=True)

    except hrms.EmployeeNotFoundError as e:
        return ToolExecutionResult(output=str(e), is_error=True)
    except hrms.InsufficientLeaveBalanceError as e:
        return ToolExecutionResult(output=str(e), is_error=True)
    except (KeyError, ValueError) as e:
        return ToolExecutionResult(output=f"Invalid tool arguments: {e}", is_error=True)
