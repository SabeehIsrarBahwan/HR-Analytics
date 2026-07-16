import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import type { Employee } from "@/types";

interface SessionState {
  employees: Employee[];
  current: Employee | null;
  setCurrentId: (id: string) => void;
  provider: string;
  loading: boolean;
}

const SessionCtx = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [provider, setProvider] = useState("openai");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.listEmployees(), api.health().catch(() => null)])
      .then(([emps, health]) => {
        setEmployees(emps);
        // Analytics-first: land as the Executive persona if present.
        const preferred = emps.find((e) => e.role === "executive") ?? emps[0];
        setCurrentId(preferred?.employee_id ?? null);
        if (health) setProvider(health.provider);
      })
      .finally(() => setLoading(false));
  }, []);

  const current = employees.find((e) => e.employee_id === currentId) ?? null;

  return (
    <SessionCtx.Provider value={{ employees, current, setCurrentId, provider, loading }}>
      {children}
    </SessionCtx.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionCtx);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}
