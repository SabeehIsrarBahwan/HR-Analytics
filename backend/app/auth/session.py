"""Session/identity context.

In a real deployment, `role` and `employee_id` come from an authenticated
session (SSO token, JWT claims, etc.) attached by middleware — never from
anything the client or the model can freely set. This POC has no real login,
so the frontend's role selector simulates that: it sends `role` +
`employee_id` on every request, and the backend treats those two fields as
the authenticated identity for the rest of the request.

The critical property this preserves: the LLM's tool-call *arguments* are
never treated as identity. See app/tools/leave_tools.py — self-service tools
don't even expose an employee_id parameter to the model, and the one tool
that takes an employee_id (hr_admin's lookup) is re-validated against this
session context, not against whatever the model passed.
"""
from dataclasses import dataclass

VALID_ROLES = {"employee", "hr_admin"}


class InvalidSessionError(Exception):
    pass


@dataclass(frozen=True)
class SessionContext:
    employee_id: str
    role: str

    def __post_init__(self):
        if self.role not in VALID_ROLES:
            raise InvalidSessionError(f"Unknown role '{self.role}'. Expected one of {VALID_ROLES}.")
        if not self.employee_id:
            raise InvalidSessionError("employee_id is required.")

    @property
    def is_hr_admin(self) -> bool:
        return self.role == "hr_admin"
