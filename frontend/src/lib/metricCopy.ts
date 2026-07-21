import type { MetricKey } from "@/types";

/**
 * Editorial copy for each headline metric: a short business explanation shown on
 * hover, and a longer "why it matters" used in the detail side panel. The
 * quantitative parts (definition, formula, inputs, factors) come from the
 * backend explain endpoint; this is the narrative layer.
 */
export interface MetricCopy {
  label: string;
  short: string; // hover tooltip — one line of business context
  whyItMatters: string;
}

export const METRIC_COPY: Record<MetricKey, MetricCopy> = {
  current_headcount: {
    label: "Headcount",
    short: "Active employees (FTE + EOR) in the current selection vs the board-approved ceiling.",
    whyItMatters:
      "Headcount is the base every workforce cost and capacity plan is built on. Tracking it against the board-approved ceiling shows whether the organization is growing to plan or drifting from it.",
  },
  open_roles: {
    label: "Open Positions",
    short: "Open positions currently posted or planned (backfill + new headcount) across the selection.",
    whyItMatters:
      "Open roles represent unrealized capacity and recruiting load. A rising count can signal delivery risk; a falling count against stable demand signals a healthy, converting pipeline.",
  },
  vacancy_rate_pct: {
    label: "Open Position Rate",
    short: "Share of board-approved positions that are currently unfilled.",
    whyItMatters:
      "Vacancy rate normalizes open roles against approved size, so you can compare a large and a small unit fairly. Sustained high vacancy is an early warning of burnout and missed plan.",
  },
  annualized_attrition_pct: {
    label: "Turnover",
    short: "Annualized voluntary + involuntary departures as a % of headcount.",
    whyItMatters:
      "Attrition drives replacement cost, lost institutional knowledge, and delivery disruption. Watching regrettable vs non-regrettable separates healthy churn from talent you meant to keep.",
  },
  budget_utilization_pct: {
    label: "Budget Utilization",
    short: "Committed workforce spend as a share of the total approved budget.",
    whyItMatters:
      "Utilization shows financial discipline. Too high risks overrun; well below the target band (85–95%) usually means headroom to accelerate hiring the business has already funded.",
  },
  workforce_health: {
    label: "Workforce Health",
    short: "Composite index blending hiring attainment, attrition control, vacancy coverage, and budget discipline.",
    whyItMatters:
      "A single, explainable signal executives can track over time — it rolls four independent workforce risks into one number without hiding the components that drive it.",
  },
};
