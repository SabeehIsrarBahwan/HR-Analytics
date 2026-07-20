import type {
  AuditRow,
  ChatResponse,
  DashboardConfig,
  DashboardData,
  Employee,
  Filters,
  HierarchyResponse,
  MetricExplanation,
  NotificationsResponse,
  Policy,
  ReportAccessRow,
  Role,
} from "@/types";

async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed: ${res.status}`);
  }
  return res.json();
}

function filterParams(f: Filters): string {
  const p = new URLSearchParams();
  if (f.country) p.set("country", f.country);
  if (f.business_unit) p.set("business_unit", f.business_unit);
  if (f.team) p.set("team", f.team);
  const s = p.toString();
  return s ? `&${s}` : "";
}

export const api = {
  listEmployees: () => getJSON<Employee[]>("/api/employees"),

  health: () => getJSON<{ status: string; provider: string }>("/api/health"),

  dashboardConfig: (employeeId: string, role: Role) =>
    getJSON<DashboardConfig>(
      `/api/dashboard/config?employee_id=${encodeURIComponent(employeeId)}&role=${role}`,
    ),

  dashboardSummary: (employeeId: string, role: Role, filters: Filters = {}) =>
    getJSON<DashboardData>(
      `/api/dashboard/summary?employee_id=${encodeURIComponent(employeeId)}&role=${role}${filterParams(filters)}`,
    ),

  explainMetric: (employeeId: string, role: Role, metric: string, filters: Filters = {}) =>
    getJSON<MetricExplanation>(
      `/api/metric/explain?employee_id=${encodeURIComponent(employeeId)}&role=${role}&metric=${metric}${filterParams(filters)}`,
    ),

  reportAccess: (employeeId: string, role: Role) =>
    getJSON<ReportAccessRow[]>(
      `/api/report-access?employee_id=${encodeURIComponent(employeeId)}&role=${role}`,
    ),

  notifications: (employeeId: string, role: Role) =>
    getJSON<NotificationsResponse>(
      `/api/notifications?employee_id=${encodeURIComponent(employeeId)}&role=${role}`,
    ),

  hierarchy: (employeeId: string, role: Role) =>
    getJSON<HierarchyResponse>(
      `/api/hierarchy?employee_id=${encodeURIComponent(employeeId)}&role=${role}`,
    ),

  listPolicies: (employeeId: string, role: Role) =>
    getJSON<Policy[]>(
      `/api/policies?employee_id=${encodeURIComponent(employeeId)}&role=${role}`,
    ),

  auditLog: (employeeId: string, role: Role) =>
    getJSON<AuditRow[]>(
      `/api/audit?employee_id=${encodeURIComponent(employeeId)}&role=${role}`,
    ),

  chat: async (message: string, employeeId: string, role: Role): Promise<ChatResponse> => {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, employee_id: employeeId, role }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.detail || `Chat failed: ${res.status}`);
    }
    return res.json();
  },
};
