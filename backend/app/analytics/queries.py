"""Workforce-analytics query functions.

These are pure, deterministic functions over the workforce dataset. They are
the single source of truth for BOTH:

  * the dashboard widget APIs (app/main.py /api/dashboard/*), and
  * the analytics LLM tools (app/tools/analytics_tools.py)

so a number the executive sees on a chart is computed the same way as a number
the Copilot quotes in chat. Nothing here talks to the LLM or the request layer;
RBAC gating lives at the tool/endpoint boundary, not in here.
"""
from .store import load

# Valid dimensions for the generic breakdown query, mapped to their JSON key
# and the label field within each row.
_BREAKDOWN_DIMENSIONS = {
    "country": ("headcount_by_country", "country"),
    "location": ("headcount_by_location", "location"),
    "grade": ("headcount_by_grade", "grade"),
    "business_unit": ("headcount_by_business_unit", "business_unit"),
    "category": ("headcount_by_category", "category"),
}


def valid_breakdown_dimensions() -> list[str]:
    return list(_BREAKDOWN_DIMENSIONS)


def headcount_summary() -> dict:
    d = load()["headcount_summary"]
    current = d["current_headcount"]
    approved = d["board_approved_headcount"]
    return {
        **d,
        "open_to_approved_gap": approved - current,
        "attainment_pct": round(100 * current / approved, 1) if approved else None,
    }


def headcount_by(dimension: str) -> list[dict]:
    if dimension not in _BREAKDOWN_DIMENSIONS:
        raise ValueError(
            f"Unknown dimension '{dimension}'. Valid: {valid_breakdown_dimensions()}"
        )
    key, _label = _BREAKDOWN_DIMENSIONS[dimension]
    return load()[key]


def headcount_trend() -> list[dict]:
    return load()["headcount_trend"]


def hiring_pipeline() -> dict:
    stages = load()["hiring_pipeline"]
    return {"stages": stages, "total_in_pipeline": sum(s["candidates"] for s in stages)}


def open_roles() -> dict:
    return load()["open_roles"]


def budget_summary() -> dict:
    return load()["budget"]


def hiring_forecast() -> list[dict]:
    return load()["hiring_forecast"]


def attrition_breakdown() -> dict:
    """Company-wide turnover breakdown (voluntary/involuntary,
    regrettable/non-regrettable) plus annualized attrition rate."""
    return load()["turnover"]


def attrition_by_business_unit(sort_by: str = "regrettable") -> list[dict]:
    """Per-business-unit turnover, sorted descending by the requested measure.

    Useful for questions like "which business unit has the highest regrettable
    attrition?" — the answer is row 0 of the default sort.
    """
    rows = load()["turnover"]["by_business_unit"]
    valid = {"regrettable", "non_regrettable", "voluntary", "involuntary", "attrition_pct"}
    if sort_by not in valid:
        raise ValueError(f"Unknown sort_by '{sort_by}'. Valid: {sorted(valid)}")
    return sorted(rows, key=lambda r: r[sort_by], reverse=True)


def staffing_gaps() -> dict:
    """Countries and business units currently below their approved staffing,
    ranked by the size of the gap. Answers "what is below approved headcount?"."""
    by_country = [
        {"country": r["country"], "current": r["current"], "approved": r["approved"],
         "gap": r["approved"] - r["current"]}
        for r in load()["headcount_by_country"]
        if r["current"] < r["approved"]
    ]
    by_bu = [
        {"business_unit": r["business_unit"], "current": r["current"], "approved": r["approved"],
         "gap": r["approved"] - r["current"]}
        for r in load()["headcount_by_business_unit"]
        if r["current"] < r["approved"]
    ]
    by_country.sort(key=lambda r: r["gap"], reverse=True)
    by_bu.sort(key=lambda r: r["gap"], reverse=True)
    return {"by_country": by_country, "by_business_unit": by_bu}


def kpis() -> dict:
    """The headline numbers for the top KPI cards on the dashboard."""
    hc = headcount_summary()
    budget = budget_summary()
    roles = open_roles()
    attrition = attrition_breakdown()
    return {
        "current_headcount": hc["current_headcount"],
        "board_approved_headcount": hc["board_approved_headcount"],
        "projected_headcount": hc["projected_headcount"],
        "open_roles": roles["total"],
        "attrition_pct": attrition["annualized_attrition_pct"],
        "budget_utilization_pct": budget["budget_utilization_pct"],
    }
