import type {
  AuditRow,
  ChatResponse,
  DashboardSummary,
  Employee,
  Policy,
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

export const api = {
  listEmployees: () => getJSON<Employee[]>("/api/employees"),

  health: () => getJSON<{ status: string; provider: string }>("/api/health"),

  dashboardSummary: (employeeId: string, role: Role) =>
    getJSON<DashboardSummary>(
      `/api/dashboard/summary?employee_id=${encodeURIComponent(employeeId)}&role=${role}`,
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
