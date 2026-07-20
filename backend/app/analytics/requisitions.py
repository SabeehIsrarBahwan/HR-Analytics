"""Open requisitions (job vacancies) + role-scoped vacancy notifications.

Vacancy alerts follow the same governance model as the rest of the platform:
senior roles (Executive/HR) receive org-wide vacancy alerts, a Manager receives
only vacancies within their own business unit, and regular employees receive
none. The scoping is applied server-side from the caller's Permissions — the
requisition list for an ineligible or out-of-scope role is never returned.
"""
import json
import os

from ..auth.governance import Permissions

REQUISITIONS_PATH = os.environ.get(
    "REQUISITIONS_PATH",
    os.path.join(os.path.dirname(__file__), "..", "..", "data", "hrms", "requisitions.json"),
)

_data: dict | None = None


def _load() -> dict:
    global _data
    if _data is None:
        with open(REQUISITIONS_PATH, "r", encoding="utf-8") as f:
            _data = json.load(f)
    return _data


def all_open() -> list[dict]:
    return [r for r in _load()["open_requisitions"] if r.get("status") == "open"]


def vacancy_notifications(perms: Permissions) -> dict:
    """Return the vacancy alerts visible to this role.

    Shape:
      {"eligible": bool, "scope": str|None, "count": int, "notifications": [...]}
    - eligible=False  -> role does not receive vacancy alerts (empty list)
    - scope set       -> manager: only their business unit's vacancies
    """
    if not perms.can_view_vacancy_alerts:
        return {"eligible": False, "scope": None, "count": 0, "notifications": []}

    rows = all_open()
    if perms.scope_business_unit:
        rows = [r for r in rows if r["business_unit"] == perms.scope_business_unit]

    # Attach the recipient hierarchy to each vacancy so the UI can *show* who is
    # notified. This mirrors the governance rule that actually gates delivery:
    # Executive + HR are alerted org-wide; the Manager of the vacancy's business
    # unit is alerted for that unit; employees are never alerted.
    enriched = [{**r, "notified": recipients_for(r)} for r in rows]

    return {
        "eligible": True,
        "scope": perms.scope_business_unit,
        "count": len(enriched),
        "notifications": enriched,
    }


def recipients_for(requisition: dict) -> list[dict]:
    """Ordered recipient hierarchy (most senior first) for a vacancy alert."""
    return [
        {"role": "Executive", "scope": "Organization"},
        {"role": "HR", "scope": "Organization"},
        {"role": "Manager", "scope": requisition["business_unit"]},
    ]
