export type Role = "employee" | "hr_admin";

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
