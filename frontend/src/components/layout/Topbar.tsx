import { Moon, Sun, ShieldCheck, User, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/hooks/useSession";
import { useTheme } from "@/hooks/useTheme";
import { NotificationBell } from "@/components/layout/NotificationBell";

const PAGE_TITLES: Record<string, string> = {
  dashboard: "Workforce Intelligence",
  copilot: "AI Assistant",
  policies: "HR Policies",
  audit: "Governance & Audit",
  architecture: "Production Architecture",
};

const PAGE_SUBTITLES: Record<string, string> = {
  dashboard: "Governed workforce analytics · FY26 Q2",
  audit: "Role-based access & report-access audit",
  architecture: "From governed data platform to consumption",
  copilot: "Developer preview · built on the governed layer",
  policies: "Developer preview · policy knowledge base",
};

const ROLE_LABELS: Record<string, string> = {
  executive: "Executive",
  hr: "HR",
  manager: "Manager",
  hr_admin: "HR Admin",
  employee: "Employee",
};

const PRIVILEGED = new Set(["executive", "hr", "hr_admin", "manager"]);

export function Topbar({ page }: { page: string }) {
  const { employees, current, setCurrentId } = useSession();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="relative z-40 flex items-center justify-between h-16 shrink-0 border-b bg-card/60 backdrop-blur px-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">{PAGE_TITLES[page] ?? "Helixa"}</h1>
        <p className="text-xs text-muted-foreground">{PAGE_SUBTITLES[page] ?? "Helixa Biosciences"}</p>
      </div>

      <div className="flex items-center gap-3">
        <Badge variant="secondary" className="hidden gap-1 sm:flex" title="Access is enforced server-side by role">
          <Lock className="h-3 w-3" />
          Governance enforced
        </Badge>

        <div className="flex items-center gap-2 rounded-md border bg-background px-2.5 py-1.5">
          {current && PRIVILEGED.has(current.role) ? (
            <ShieldCheck className="h-4 w-4 text-primary" />
          ) : (
            <User className="h-4 w-4 text-muted-foreground" />
          )}
          <select
            value={current?.employee_id ?? ""}
            onChange={(e) => setCurrentId(e.target.value)}
            className="bg-transparent text-sm font-medium outline-none cursor-pointer"
          >
            {employees.map((e) => (
              <option key={e.employee_id} value={e.employee_id}>
                {e.name} · {ROLE_LABELS[e.role] ?? e.role}
              </option>
            ))}
          </select>
        </div>

        <NotificationBell />

        <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </div>
    </header>
  );
}
