import { LayoutDashboard, ShieldCheck, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

export type PageKey = "dashboard" | "audit";

interface NavItem {
  key: PageKey;
  label: string;
  icon: typeof LayoutDashboard;
}

// A single, combined workforce-intelligence surface. The AI assistant lives in
// a floating chat (not a nav tab); governance/audit is kept as it was called out
// as useful.
const NAV: NavItem[] = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "audit", label: "Governance & Audit", icon: ShieldCheck },
];

export function Sidebar({ active, onNavigate }: { active: PageKey; onNavigate: (key: PageKey) => void }) {
  return (
    <aside className="hidden md:flex w-60 shrink-0 flex-col border-r bg-card">
      <div className="flex h-16 items-center gap-2.5 border-b px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <FlaskConical className="h-5 w-5" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold">Helixa</div>
          <div className="text-xs text-muted-foreground">Workforce Intelligence</div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {NAV.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => onNavigate(key)}
            className={cn(
              "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150",
              active === key
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </nav>

      <div className="border-t p-4">
        <div className="rounded-md bg-muted px-3 py-2.5 text-xs text-muted-foreground">
          Governed workforce analytics · AI assistant in-app (preview)
        </div>
      </div>
    </aside>
  );
}
