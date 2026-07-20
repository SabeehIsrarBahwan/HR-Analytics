"""Server-side governance: what each role may see, and at what data scope.

This is the single place that decides sensitive-metric visibility and data
scope. Dashboard endpoints call `for_session()` and honor the result — the UI
never decides access, it only reflects the config the server returns. That
means a manager cannot reach another business unit's data by editing the
client, and an employee cannot pull financials by crafting a request: the
server omits the data from the payload and 403s the dedicated endpoints.
"""
from dataclasses import dataclass, field

from .session import SessionContext

PERSONA_LABELS = {
    "executive": "Executive",
    "hr": "HR",
    "manager": "Manager",
    "hr_admin": "HR Admin",
    "employee": "Employee",
}


@dataclass(frozen=True)
class Permissions:
    persona: str
    can_view_financials: bool
    can_view_attrition: bool
    can_view_forecast: bool
    can_view_pipeline: bool
    can_view_health: bool
    can_view_recommendations: bool
    can_view_report_audit: bool
    # Vacancy/open-requisition alerts go to senior roles only (hierarchy).
    can_view_vacancy_alerts: bool
    # Org-hierarchy ("Select Hierarchy") selector — senior roles only.
    can_use_hierarchy: bool
    # None => whole organization; a string => restricted to that business unit.
    scope_business_unit: str | None
    # Dimensions this persona may drill into, outermost first.
    drilldown_dims: list[str] = field(default_factory=list)

    @property
    def scoped(self) -> bool:
        return self.scope_business_unit is not None


_FULL_DRILLDOWN = ["country", "business_unit", "team"]


def for_session(session: SessionContext) -> Permissions:
    role = session.role
    persona = PERSONA_LABELS.get(role, role)

    if role in ("executive", "hr", "hr_admin"):
        return Permissions(
            persona=persona,
            can_view_financials=True,
            can_view_attrition=True,
            can_view_forecast=True,
            can_view_pipeline=True,
            can_view_health=True,
            can_view_recommendations=True,
            # Executives get the report-access audit too; hr/hr_admin always do.
            can_view_report_audit=True,
            can_view_vacancy_alerts=True,  # org-wide vacancy alerts
            can_use_hierarchy=True,        # full org tree
            scope_business_unit=None,
            drilldown_dims=_FULL_DRILLDOWN,
        )

    if role == "manager":
        return Permissions(
            persona=persona,
            can_view_financials=False,           # no company-wide budget
            can_view_attrition=True,             # but only within their own BU
            can_view_forecast=False,
            can_view_pipeline=True,
            can_view_health=True,
            can_view_recommendations=True,
            can_view_report_audit=False,
            can_view_vacancy_alerts=True,  # but only for their own business unit
            can_use_hierarchy=True,        # but only their own branch of the org tree
            scope_business_unit=session.business_unit,
            # Already inside one BU; managers drill BU -> team.
            drilldown_dims=["business_unit", "team"],
        )

    # employee (and any fallback): minimal, non-sensitive high-level view only.
    return Permissions(
        persona=persona,
        can_view_financials=False,
        can_view_attrition=False,
        can_view_forecast=False,
        can_view_pipeline=False,
        can_view_health=False,
        can_view_recommendations=False,
        can_view_report_audit=False,
        can_view_vacancy_alerts=False,  # lower positions do not receive vacancy alerts
        can_use_hierarchy=False,        # no org-hierarchy selector for employees
        scope_business_unit=None,
        drilldown_dims=["country"],
    )
