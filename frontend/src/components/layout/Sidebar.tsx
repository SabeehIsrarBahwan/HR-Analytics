import { LayoutDashboard, Sparkles, FileText, ScrollText, Settings, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

export type PageKey = "dashboard" | "copilot" | "policies" | "audit" | "settings";

const NAV: { key: PageKey; label: string; icon: typeof LayoutDashboard }[] = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "copilot", label: "AI Copilot", icon: Sparkles },
  { key: "policies", label: "Policies", icon: FileText },
  { key: "audit", label: "Audit Logs", icon: ScrollText },
  { key: "settings", label: "Settings", icon: Settings },
];

export function Sidebar({
  active,
  onNavigate,
}: {
  active: PageKey;
  onNavigate: (key: PageKey) => void;
}) {
  return (
    <aside className="hidden md:flex w-60 shrink-0 flex-col border-r bg-card">
      <div className="flex items-center gap-2.5 px-5 h-16 border-b">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <FlaskConical className="h-5 w-5" />
        </div>
        <div className="leading-tight">
          <div className="font-semibold text-sm">Helixa</div>
          <div className="text-xs text-muted-foreground">HR Operations Copilot</div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {NAV.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => onNavigate(key)}
            className={cn(
              "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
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
      <div className="p-4 border-t">
        <div className="rounded-md bg-muted px-3 py-2.5 text-xs text-muted-foreground">
          Proof of concept · mock enterprise data
        </div>
      </div>
    </aside>
  );
}
