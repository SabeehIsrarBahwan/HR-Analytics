"""Workforce-analytics query layer.

Everything derives from a single governed *fact table* — `teams` in
workforce.json — so every aggregation (by country, business unit, or team),
every cross-filter, and every drill-down is computed from one internally
consistent source of truth. This mirrors how the production system would work
against a governed Snowflake model (see the Architecture page): one fact table,
many consistent views.

Pure and deterministic; no LLM, no request/permission logic. RBAC/scope is
applied by the caller (dashboard endpoints) by passing an already-scoped team
list into these functions.
"""
from .store import load

FILTER_DIMS = ("country", "business_unit", "team")


# --------------------------------------------------------------------------- #
# Fact-table access + filtering                                                #
# --------------------------------------------------------------------------- #
def teams() -> list[dict]:
    return load()["teams"]


def filter_teams(
    rows: list[dict] | None = None,
    *,
    country: str | None = None,
    business_unit: str | None = None,
    team: str | None = None,
) -> list[dict]:
    rows = rows if rows is not None else teams()
    out = rows
    if country:
        out = [r for r in out if r["country"] == country]
    if business_unit:
        out = [r for r in out if r["business_unit"] == business_unit]
    if team:
        out = [r for r in out if r["team"] == team]
    return out


# --------------------------------------------------------------------------- #
# Aggregation                                                                  #
# --------------------------------------------------------------------------- #
def aggregate(rows: list[dict]) -> dict:
    hc = sum(r["headcount"] for r in rows)
    approved = sum(r["approved"] for r in rows)
    open_roles = sum(r["open_roles"] for r in rows)
    voluntary = sum(r["voluntary_exits"] for r in rows)
    involuntary = sum(r["involuntary_exits"] for r in rows)
    regrettable = sum(r["regrettable_exits"] for r in rows)
    non_regrettable = sum(r["non_regrettable_exits"] for r in rows)
    committed = sum(r["committed_budget"] for r in rows)
    exits = voluntary + involuntary
    return {
        "headcount": hc,
        "approved": approved,
        "open_roles": open_roles,
        "voluntary": voluntary,
        "involuntary": involuntary,
        "regrettable": regrettable,
        "non_regrettable": non_regrettable,
        "total_exits": exits,
        "committed_budget": committed,
        "attrition_pct": round(100 * exits / hc, 1) if hc else 0.0,
        "regrettable_pct": round(100 * regrettable / hc, 1) if hc else 0.0,
        "vacancy_rate_pct": round(100 * (approved - hc) / approved, 1) if approved else 0.0,
        "attainment_pct": round(100 * hc / approved, 1) if approved else 0.0,
    }


def breakdown(rows: list[dict], dim: str) -> list[dict]:
    """Group the given (already-scoped/filtered) rows by a dimension."""
    if dim not in FILTER_DIMS:
        raise ValueError(f"Unknown dimension '{dim}'. Valid: {list(FILTER_DIMS)}")
    groups: dict[str, list[dict]] = {}
    for r in rows:
        groups.setdefault(r[dim], []).append(r)
    out = []
    for label, grp in groups.items():
        agg = aggregate(grp)
        out.append(
            {
                "label": label,
                "current": agg["headcount"],
                "approved": agg["approved"],
                "open_roles": agg["open_roles"],
                "regrettable": agg["regrettable"],
                "non_regrettable": agg["non_regrettable"],
                "voluntary": agg["voluntary"],
                "involuntary": agg["involuntary"],
                "attrition_pct": agg["attrition_pct"],
                "gap": max(0, agg["approved"] - agg["headcount"]),
            }
        )
    out.sort(key=lambda x: x["current"], reverse=True)
    return out


def grade_distribution(headcount: int) -> list[dict]:
    """Grade isn't in the fact table; apply the org grade ratios to the
    (possibly filtered) headcount so the grade chart still responds to filters,
    approximately."""
    ratios = load()["grade_ratios"]
    return [{"grade": g["grade"], "current": round(headcount * g["ratio"])} for g in ratios]


def category_split(headcount: int) -> list[dict]:
    total = aggregate(teams())["headcount"]
    share = headcount / total if total else 0
    return [{"category": c["category"], "current": round(c["current"] * share)} for c in load()["category_split"]]


def staffing_gaps(rows: list[dict]) -> dict:
    by_country = [g for g in breakdown(rows, "country") if g["gap"] > 0]
    by_bu = [g for g in breakdown(rows, "business_unit") if g["gap"] > 0]
    by_country.sort(key=lambda g: g["gap"], reverse=True)
    by_bu.sort(key=lambda g: g["gap"], reverse=True)
    return {
        "by_country": [{"country": g["label"], "current": g["current"], "approved": g["approved"], "gap": g["gap"]} for g in by_country],
        "by_business_unit": [{"business_unit": g["label"], "current": g["current"], "approved": g["approved"], "gap": g["gap"]} for g in by_bu],
    }


def hiring_pipeline(scale_share: float = 1.0) -> dict:
    stages = [
        {"stage": s["stage"], "candidates": round(s["candidates"] * scale_share)}
        for s in load()["hiring_pipeline"]
    ]
    return {"stages": stages, "total_in_pipeline": sum(s["candidates"] for s in stages)}


def hiring_forecast() -> list[dict]:
    return load()["hiring_forecast"]


def budget_summary() -> dict:
    return load()["budget"]


# --------------------------------------------------------------------------- #
# Period comparison + variance                                                #
# --------------------------------------------------------------------------- #
def period_snapshots() -> list[dict]:
    return load()["period_snapshots"]


def _org_snapshots() -> tuple[dict, dict]:
    return load()["current_snapshot"], load()["previous_snapshot"]


def _pct_change(current: float, previous: float) -> float:
    if not previous:
        return 0.0
    return round(100 * (current - previous) / previous, 1)


# For a metric, whether an increase is "good" (used by the UI to color trend
# arrows). Attrition/open roles/vacancy up = bad.
METRIC_DIRECTION = {
    "current_headcount": "up_good",
    "annualized_attrition_pct": "down_good",
    "open_roles": "down_good",
    "budget_utilization_pct": "up_good",
    "vacancy_rate_pct": "down_good",
}


def kpis_with_variance(rows: list[dict]) -> dict:
    """Headline KPIs for the executive summary cards, with period-over-period
    variance. Computed on the scoped (org or manager-BU) team set. Previous
    values for a scoped view are approximated from the org-level period deltas
    so trend arrows remain meaningful under scope."""
    cur = aggregate(rows)
    org_cur, org_prev = _org_snapshots()

    hc_ratio = org_prev["current_headcount"] / org_cur["current_headcount"] if org_cur["current_headcount"] else 1
    open_ratio = org_prev["open_roles"] / org_cur["open_roles"] if org_cur["open_roles"] else 1
    attr_delta = org_prev["annualized_attrition_pct"] - org_cur["annualized_attrition_pct"]

    metrics = {
        "current_headcount": {
            "value": cur["headcount"],
            "previous": round(cur["headcount"] * hc_ratio),
        },
        "annualized_attrition_pct": {
            "value": cur["attrition_pct"],
            "previous": round(cur["attrition_pct"] + attr_delta, 1),
        },
        "open_roles": {
            "value": cur["open_roles"],
            "previous": round(cur["open_roles"] * open_ratio),
        },
        "vacancy_rate_pct": {
            "value": cur["vacancy_rate_pct"],
            "previous": org_prev["vacancy_rate_pct"],
        },
        "budget_utilization_pct": {
            "value": budget_summary()["budget_utilization_pct"],
            "previous": org_prev["budget_utilization_pct"],
        },
    }
    for name, m in metrics.items():
        m["change_pct"] = _pct_change(m["value"], m["previous"])
        m["direction"] = METRIC_DIRECTION[name]
        delta = m["value"] - m["previous"]
        improving = (delta > 0) if m["direction"] == "up_good" else (delta < 0)
        m["trend"] = "flat" if abs(delta) < 1e-9 else ("improving" if improving else "worsening")
    return metrics


# --------------------------------------------------------------------------- #
# Workforce Health score (rule-based, transparent)                            #
# --------------------------------------------------------------------------- #
def _clamp(v: float) -> float:
    return max(0.0, min(100.0, v))


def workforce_health(rows: list[dict]) -> dict:
    agg = aggregate(rows)
    pipeline_total = hiring_pipeline().get("total_in_pipeline", 0)

    hiring = _clamp((agg["attainment_pct"] - 80) / (100 - 80) * 100)          # attainment vs approved
    attrition = _clamp(100 - (agg["regrettable_pct"] - 2) * 16)               # lower regrettable = better
    vacancy = _clamp(100 - agg["vacancy_rate_pct"] * 3.2)                     # lower vacancy = better
    util = budget_summary()["budget_utilization_pct"]
    budget = _clamp(100 - abs(util - 90) * 3)                                 # ~90% is ideal

    weights = {"hiring": 0.25, "attrition": 0.30, "vacancy": 0.20, "budget": 0.25}
    components = {"hiring": round(hiring), "attrition": round(attrition), "vacancy": round(vacancy), "budget": round(budget)}
    score = round(sum(components[k] * weights[k] for k in weights))

    band = (
        "Excellent" if score >= 80 else
        "Good" if score >= 65 else
        "Fair" if score >= 50 else
        "At Risk"
    )
    return {
        "score": score,
        "band": band,
        "components": [
            {"key": "hiring", "label": "Hiring Attainment", "score": components["hiring"], "weight": weights["hiring"]},
            {"key": "attrition", "label": "Attrition Control", "score": components["attrition"], "weight": weights["attrition"]},
            {"key": "vacancy", "label": "Vacancy Coverage", "score": components["vacancy"], "weight": weights["vacancy"]},
            {"key": "budget", "label": "Budget Discipline", "score": components["budget"], "weight": weights["budget"]},
        ],
        "pipeline_coverage": round(pipeline_total / agg["open_roles"], 2) if agg["open_roles"] else None,
    }


# --------------------------------------------------------------------------- #
# Rule-based recommendations (NOT AI-generated)                                #
# --------------------------------------------------------------------------- #
def recommendations(rows: list[dict]) -> list[dict]:
    recs: list[dict] = []
    agg = aggregate(rows)

    gaps = staffing_gaps(rows)
    if gaps["by_business_unit"]:
        top = gaps["by_business_unit"][0]
        if top["gap"] >= 6:
            recs.append({
                "severity": "high",
                "title": f"Accelerate hiring in {top['business_unit']}",
                "detail": f"{top['gap']} roles short of approved ({top['current']}/{top['approved']}). Largest staffing gap in view.",
                "metric": "vacancy_rate_pct",
            })

    bu_attr = sorted(breakdown(rows, "business_unit"), key=lambda b: b["regrettable"], reverse=True)
    if bu_attr and bu_attr[0]["regrettable"] >= 4:
        b = bu_attr[0]
        recs.append({
            "severity": "medium",
            "title": f"Investigate regrettable attrition in {b['label']}",
            "detail": f"{b['regrettable']} regrettable exits YTD ({b['attrition_pct']}% attrition) — highest in view.",
            "metric": "annualized_attrition_pct",
        })

    util = budget_summary()["budget_utilization_pct"]
    if util < 85:
        recs.append({
            "severity": "low",
            "title": "Budget underutilized — capacity to accelerate",
            "detail": f"Utilization at {util}%, below the 85–95% target band. Headroom exists to pull hiring forward.",
            "metric": "budget_utilization_pct",
        })

    coverage = None
    if agg["open_roles"]:
        coverage = round(hiring_pipeline()["total_in_pipeline"] / agg["open_roles"], 2)
    if coverage is not None and coverage < 3:
        recs.append({
            "severity": "medium",
            "title": "Pipeline thin relative to open roles",
            "detail": f"Only {coverage}× candidates in pipeline per open role; below the 3× healthy coverage guideline.",
            "metric": "open_roles",
        })

    if not recs:
        recs.append({
            "severity": "low",
            "title": "No material workforce risks detected",
            "detail": "All monitored metrics are within healthy thresholds for the current selection.",
            "metric": "workforce_health",
        })
    return recs


# --------------------------------------------------------------------------- #
# "Explain this metric" payloads                                              #
# --------------------------------------------------------------------------- #
def explain_metric(metric: str, rows: list[dict]) -> dict:
    agg = aggregate(rows)
    org_cur, org_prev = _org_snapshots()

    if metric == "current_headcount":
        return {
            "metric": metric,
            "label": "Current Headcount",
            "value": agg["headcount"],
            "definition": "Active employees (FTE + EOR) in the current selection as of the reporting date.",
            "formula": "Σ headcount over all teams in the current scope/filter",
            "inputs": [{"label": "Teams in view", "value": len(rows)}, {"label": "Board-approved ceiling", "value": agg["approved"]}],
            "factors": breakdown(rows, "business_unit")[:6],
            "comparison": {"previous_period": load().get("previous_period"), "previous_value": round(agg["headcount"] * (org_prev["current_headcount"] / org_cur["current_headcount"]))},
        }
    if metric == "annualized_attrition_pct":
        return {
            "metric": metric,
            "label": "Annualized Attrition",
            "value": agg["attrition_pct"],
            "definition": "Voluntary + involuntary exits over the period, expressed as an annualized % of headcount.",
            "formula": "100 × (voluntary + involuntary exits) ÷ headcount",
            "inputs": [
                {"label": "Voluntary exits", "value": agg["voluntary"]},
                {"label": "Involuntary exits", "value": agg["involuntary"]},
                {"label": "Regrettable exits", "value": agg["regrettable"]},
                {"label": "Headcount", "value": agg["headcount"]},
            ],
            "factors": [{"label": b["label"], "current": b["attrition_pct"], "regrettable": b["regrettable"]} for b in sorted(breakdown(rows, "business_unit"), key=lambda x: x["attrition_pct"], reverse=True)[:6]],
            "comparison": {"previous_period": load().get("previous_period"), "previous_value": org_prev["annualized_attrition_pct"]},
        }
    if metric == "open_roles":
        return {
            "metric": metric,
            "label": "Open Roles",
            "value": agg["open_roles"],
            "definition": "Requisitions currently open across the selection (backfill + new headcount).",
            "formula": "Σ open_roles over all teams in scope",
            "inputs": [{"label": "Staffing gap (approved − current)", "value": max(0, agg["approved"] - agg["headcount"])}],
            "factors": [{"label": b["label"], "current": b["open_roles"]} for b in sorted(breakdown(rows, "business_unit"), key=lambda x: x["open_roles"], reverse=True)[:6]],
            "comparison": {"previous_period": load().get("previous_period"), "previous_value": org_prev["open_roles"]},
        }
    if metric == "vacancy_rate_pct":
        return {
            "metric": metric,
            "label": "Vacancy Rate",
            "value": agg["vacancy_rate_pct"],
            "definition": "Share of board-approved positions currently unfilled.",
            "formula": "100 × (approved − current) ÷ approved",
            "inputs": [{"label": "Approved", "value": agg["approved"]}, {"label": "Current", "value": agg["headcount"]}],
            "factors": [{"label": g["business_unit"], "current": g["gap"]} for g in staffing_gaps(rows)["by_business_unit"][:6]],
            "comparison": {"previous_period": load().get("previous_period"), "previous_value": org_prev["vacancy_rate_pct"]},
        }
    if metric == "budget_utilization_pct":
        b = budget_summary()
        return {
            "metric": metric,
            "label": "Budget Utilization",
            "value": b["budget_utilization_pct"],
            "definition": "Committed workforce spend as a share of the total approved budget.",
            "formula": "100 × committed_spend ÷ total_budget",
            "inputs": [
                {"label": "Committed spend", "value": b["committed_spend"]},
                {"label": "Total budget", "value": b["total_budget"]},
                {"label": "Avg cost / FTE", "value": b["average_fully_loaded_cost_per_fte"]},
            ],
            "factors": [],
            "comparison": {"previous_period": load().get("previous_period"), "previous_value": org_prev["budget_utilization_pct"]},
        }
    if metric == "workforce_health":
        h = workforce_health(rows)
        return {
            "metric": metric,
            "label": "Workforce Health Score",
            "value": h["score"],
            "definition": f"Composite health index ({h['band']}) blending hiring attainment, attrition control, vacancy coverage, and budget discipline.",
            "formula": "Weighted average of four sub-scores (0–100)",
            "inputs": [{"label": c["label"], "value": f"{c['score']} (×{c['weight']})"} for c in h["components"]],
            "factors": [],
            "comparison": {},
        }
    raise ValueError(f"No explanation available for metric '{metric}'")


# --------------------------------------------------------------------------- #
# Backward-compatible surface for the LLM analytics tools (whole-org views)    #
# --------------------------------------------------------------------------- #
def headcount_summary() -> dict:
    agg = aggregate(teams())
    return {
        "starting_headcount": load()["previous_snapshot"]["current_headcount"],
        "current_headcount": agg["headcount"],
        "board_approved_headcount": agg["approved"],
        "projected_headcount": load()["projected_headcount_fy_end"],
        "additional_approved_headcount": load()["additional_approved_headcount"],
        "open_to_approved_gap": agg["approved"] - agg["headcount"],
        "attainment_pct": agg["attainment_pct"],
    }


def headcount_by(dimension: str) -> list[dict]:
    if dimension == "grade":
        return grade_distribution(aggregate(teams())["headcount"])
    if dimension == "category":
        return category_split(aggregate(teams())["headcount"])
    if dimension == "location":
        dimension = "country"  # location no longer separately modeled
    rows = breakdown(teams(), dimension)
    key = dimension
    return [{key: r["label"], "current": r["current"], "approved": r["approved"]} for r in rows]


def valid_breakdown_dimensions() -> list[str]:
    return ["country", "business_unit", "grade", "category"]


def open_roles() -> dict:
    agg = aggregate(teams())
    backfill = round(agg["open_roles"] * 0.36)
    return {
        "total": agg["open_roles"],
        "posted": round(agg["open_roles"] * 0.69),
        "not_posted": agg["open_roles"] - round(agg["open_roles"] * 0.69),
        "backfill": backfill,
        "new_headcount": agg["open_roles"] - backfill,
        "by_business_unit": [{"business_unit": r["label"], "open": r["open_roles"]} for r in breakdown(teams(), "business_unit")],
    }


def attrition_breakdown() -> dict:
    agg = aggregate(teams())
    return {
        "period": "FY2026 YTD",
        "total_exits": agg["total_exits"],
        "voluntary": agg["voluntary"],
        "involuntary": agg["involuntary"],
        "regrettable": agg["regrettable"],
        "non_regrettable": agg["non_regrettable"],
        "annualized_attrition_pct": agg["attrition_pct"],
        "by_business_unit": [
            {"business_unit": r["label"], "regrettable": r["regrettable"], "non_regrettable": r["non_regrettable"], "attrition_pct": r["attrition_pct"]}
            for r in breakdown(teams(), "business_unit")
        ],
    }


def attrition_by_business_unit(sort_by: str = "regrettable") -> list[dict]:
    valid = {"regrettable", "non_regrettable", "attrition_pct"}
    if sort_by not in valid:
        raise ValueError(f"Unknown sort_by '{sort_by}'. Valid: {sorted(valid)}")
    rows = breakdown(teams(), "business_unit")
    return sorted(rows, key=lambda r: r[sort_by], reverse=True)


def kpis() -> dict:
    agg = aggregate(teams())
    return {
        "current_headcount": agg["headcount"],
        "board_approved_headcount": agg["approved"],
        "projected_headcount": load()["projected_headcount_fy_end"],
        "open_roles": agg["open_roles"],
        "attrition_pct": agg["attrition_pct"],
        "budget_utilization_pct": budget_summary()["budget_utilization_pct"],
    }


def headcount_trend() -> list[dict]:
    return load()["headcount_trend"]


def monthly_series() -> list[dict]:
    """Calendar monthly series (2024-01 onward): headcount, hires,
    open_positions. Powers the headcount trend, the hiring-vs-open-positions
    trend, and the year dropdown."""
    return load().get("monthly_series", [])
