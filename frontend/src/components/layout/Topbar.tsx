import { Moon, Sun, ShieldCheck, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/hooks/useSession";
import { useTheme } from "@/hooks/useTheme";

const PAGE_TITLES: Record<string, string> = {
  dashboard: "Workforce Intelligence",
  copilot: "AI Assistant",
  policies: "HR Policies",
  audit: "Governance & Audit",
  future: "Future Capabilities",
  architecture: "Production Architecture",
  settings: "Settings",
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
  const { employees, current, setCurrentId, provider } = useSession();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="flex items-center justify-between h-16 shrink-0 border-b bg-card/60 backdrop-blur px-6">
      <div>
        <h1 className="text-lg font-semibold">{PAGE_TITLES[page] ?? "Helixa"}</h1>
        <p className="text-xs text-muted-foreground">Helixa Biosciences · FY2026</p>
      </div>

      <div className="flex items-center gap-3">
        <Badge variant="secondary" className="hidden sm:flex">
          Provider: {provider}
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

        <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </div>
    </header>
  );
}
