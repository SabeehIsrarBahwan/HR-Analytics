export type Role = "employee" | "manager" | "hr" | "executive" | "hr_admin";

export interface Employee {
  employee_id: string;
  name: string;
  role: Role;
}

export interface ChatResponse {
  answer: string;
  sources: string[];
  confidence: "high" | "medium" | "low" | null;
  escalated: boolean;
  tool_used: string | null;
  provider: string;
}

export interface AuditRow {
  id: number;
  timestamp: string;
  employee_id: string;
  role: string;
  question: string;
  answer: string;
  sources: string[];
  confidence: string | null;
  escalated: boolean;
  guardrail_category: string | null;
  tool_used: string | null;
  provider: string;
}

export interface Kpis {
  current_headcount: number;
  board_approved_headcount: number;
  projected_headcount: number;
  open_roles: number;
  attrition_pct: number;
  budget_utilization_pct: number;
}

export interface DashboardSummary {
  kpis: Kpis;
  headcount_summary: Record<string, number | string | null>;
  headcount_trend: { month: string; headcount: number }[];
  headcount_by_country: { country: string; current: number; approved: number }[];
  headcount_by_grade: { grade: string; current: number }[];
  headcount_by_business_unit: { business_unit: string; current: number; approved: number }[];
  headcount_by_category: { category: string; current: number }[];
  hiring_pipeline: { stages: { stage: string; candidates: number }[]; total_in_pipeline: number };
  open_roles: {
    total: number;
    posted: number;
    not_posted: number;
    backfill: number;
    new_headcount: number;
    by_business_unit: { business_unit: string; open: number }[];
  };
  staffing_gaps: {
    by_country: { country: string; current: number; approved: number; gap: number }[];
    by_business_unit: { business_unit: string; current: number; approved: number; gap: number }[];
  };
  is_hr_admin: boolean;
  budget?: {
    original_budget: number;
    additional_budget: number;
    total_budget: number;
    committed_spend: number;
    budget_utilization_pct: number;
    average_fully_loaded_cost_per_fte: number;
    average_cost_per_eor: number;
  };
  attrition?: {
    total_exits: number;
    voluntary: number;
    involuntary: number;
    regrettable: number;
    non_regrettable: number;
    annualized_attrition_pct: number;
    by_business_unit: {
      business_unit: string;
      voluntary: number;
      involuntary: number;
      regrettable: number;
      non_regrettable: number;
      attrition_pct: number;
    }[];
  };
  hiring_forecast?: {
    quarter: string;
    planned_hires: number;
    projected_headcount: number;
    budget_normalized_cost: number;
  }[];
}

export interface Policy {
  filename: string;
  title: string;
  visibility: string;
  content: string;
}

// --- Workforce Intelligence platform ---
export type MetricKey =
  | "current_headcount"
  | "annualized_attrition_pct"
  | "open_roles"
  | "vacancy_rate_pct"
  | "budget_utilization_pct"
  | "workforce_health";

export interface KpiMetric {
  value: number;
  previous: number;
  change_pct: number;
  direction: "up_good" | "down_good";
  trend: "improving" | "worsening" | "flat";
}

export interface DashboardPermissions {
  financials: boolean;
  attrition: boolean;
  forecast: boolean;
  pipeline: boolean;
  health: boolean;
  recommendations: boolean;
  report_audit?: boolean;
}

export interface DashboardConfig {
  persona: string;
  role: string;
  scope_business_unit: string | null;
  permissions: DashboardPermissions;
  drilldown_dims: string[];
  filter_options: { country: string[]; business_unit: string[]; team: string[] };
  current_period: string;
  previous_period: string;
}

export interface BreakdownRow {
  label: string;
  current: number;
  approved: number;
  open_roles: number;
  regrettable: number;
  non_regrettable: number;
  voluntary: number;
  involuntary: number;
  attrition_pct: number;
  gap: number;
}

export interface HealthComponent {
  key: string;
  label: string;
  score: number;
  weight: number;
}

export interface WorkforceHealth {
  score: number;
  band: "Excellent" | "Good" | "Fair" | "At Risk";
  components: HealthComponent[];
  pipeline_coverage: number | null;
}

export interface Recommendation {
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
  metric: string;
}

export interface DashboardData {
  persona: string;
  applied_filters: { country?: string; business_unit?: string; team?: string };
  kpis: Record<MetricKey, KpiMetric>;
  headcount_trend: { month: string; headcount: number }[];
  monthly_series: { month: string; headcount: number; hires: number; open_positions: number }[];
  by_country: BreakdownRow[];
  by_business_unit: BreakdownRow[];
  by_team: BreakdownRow[];
  by_grade: { grade: string; current: number }[];
  by_category: { category: string; current: number }[];
  staffing_gaps: {
    by_country: { country: string; current: number; approved: number; gap: number }[];
    by_business_unit: { business_unit: string; current: number; approved: number; gap: number }[];
  };
  period_snapshots: PeriodSnapshot[];
  permissions: DashboardPermissions;
  hiring_pipeline?: { stages: { stage: string; candidates: number }[]; total_in_pipeline: number };
  workforce_health?: WorkforceHealth;
  recommendations?: Recommendation[];
  attrition?: { summary: Record<string, number>; by_business_unit: BreakdownRow[] };
  budget?: {
    original_budget: number;
    additional_budget: number;
    total_budget: number;
    committed_spend: number;
    budget_utilization_pct: number;
    average_fully_loaded_cost_per_fte: number;
    average_cost_per_eor: number;
  };
  hiring_forecast?: {
    quarter: string;
    planned_hires: number;
    projected_headcount: number;
    budget_normalized_cost: number;
  }[];
}

export interface PeriodSnapshot {
  period: string;
  current_headcount: number;
  annualized_attrition_pct: number;
  open_roles: number;
  budget_utilization_pct: number;
  board_approved_headcount: number;
  vacancy_rate_pct: number;
}

export interface MetricExplanation {
  metric: string;
  label: string;
  value: number;
  definition: string;
  formula: string;
  inputs: { label: string; value: number | string }[];
  factors: Record<string, number | string>[];
  comparison: { previous_period?: string; previous_value?: number };
}

export interface ReportAccessRow {
  id: number;
  timestamp: string;
  employee_id: string;
  role: string;
  report: string;
  scope: string | null;
  filters: Record<string, string>;
  sensitive: boolean;
}

export interface Filters {
  country?: string;
  business_unit?: string;
  team?: string;
}

export interface OrgNode {
  id: string;
  name: string;
  title: string;
  scope: { business_unit?: string; team?: string };
  headcount: number;
  children: OrgNode[];
}

export interface HierarchyResponse {
  eligible: boolean;
  root: OrgNode | null;
}

export interface Recipient {
  role: string;
  scope: string;
}

export interface Requisition {
  id: string;
  title: string;
  business_unit: string;
  team: string;
  country: string;
  grade: string;
  priority: "High" | "Medium" | "Low";
  posted_date: string;
  hiring_manager: string;
  status: string;
  is_new?: boolean;
  notified?: Recipient[];
}

export interface NotificationsResponse {
  eligible: boolean;
  scope: string | null;
  count: number;
  notifications: Requisition[];
}
