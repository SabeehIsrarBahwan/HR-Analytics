"""Session/identity context.

In a real deployment, `role` (and any data scope like a manager's business unit)
comes from an authenticated session — SSO token / JWT claims attached by
middleware — never from anything the client or the model can freely set. This
POC has no real login, so the frontend's persona selector simulates that: it
sends `employee_id` + `role`, and the backend treats those as the authenticated
identity and derives everything else (scope, permissions) server-side.

Roles
-----
Analytics personas (drive the Workforce Intelligence dashboards):
  * executive — org-wide, all sensitive metrics, full drill-down
  * hr        — org-wide workforce + sensitive HR metrics + report audit
  * manager   — scoped to their OWN business unit only
Operational roles (used by the secondary AI assistant / leave self-service):
  * employee  — minimal, own leave self-service
  * hr_admin  — privileged HR operations (leave admin tool, interaction audit)

The critical property preserved throughout: neither the client nor the LLM ever
sets identity, scope, or permissions. The manager's business-unit scope is
resolved server-side from the HR record, not accepted from the request.
"""
from dataclasses import dataclass

VALID_ROLES = {"employee", "manager", "hr", "executive", "hr_admin"}

# Roles treated as privileged HR operators for the existing AI/leave admin and
# interaction-audit features (kept for backward compatibility).
_HR_PRIVILEGED = {"hr", "hr_admin"}


class InvalidSessionError(Exception):
    pass


@dataclass(frozen=True)
class SessionContext:
    employee_id: str
    role: str
    business_unit: str | None = None  # resolved server-side; scopes managers

    def __post_init__(self):
        if self.role not in VALID_ROLES:
            raise InvalidSessionError(f"Unknown role '{self.role}'. Expected one of {sorted(VALID_ROLES)}.")
        if not self.employee_id:
            raise InvalidSessionError("employee_id is required.")

    @property
    def is_hr_admin(self) -> bool:
        # Preserved semantics: the interaction-audit endpoint and the leave
        # admin lookup tool key off this. hr_admin only.
        return self.role == "hr_admin"

    @property
    def is_hr(self) -> bool:
        return self.role in _HR_PRIVILEGED

    @classmethod
    def create(cls, employee_id: str, role: str) -> "SessionContext":
        """Build a session, resolving a manager's business-unit scope from the
        HR record server-side (never from the request)."""
        business_unit = None
        if role == "manager":
            # Lazy import avoids a module cycle (tools -> auth).
            from ..tools import hrms

            try:
                business_unit = hrms.get_employee(employee_id).get("business_unit")
            except Exception:
                business_unit = None
        return cls(employee_id=employee_id, role=role, business_unit=business_unit)
