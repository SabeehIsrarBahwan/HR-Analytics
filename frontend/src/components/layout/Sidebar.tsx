import {
  LayoutDashboard,
  ShieldCheck,
  Rocket,
  Network,
  Sparkles,
  FileText,
  FlaskConical,
  FlaskRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SHOW_AI_PREVIEW } from "@/lib/featureFlags";

export type PageKey =
  | "dashboard"
  | "audit"
  | "future"
  | "architecture"
  | "copilot"
  | "policies";

interface NavItem {
  key: PageKey;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: string;
}

// The four primary analytics experiences — the product.
const PRIMARY: NavItem[] = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "audit", label: "Governance & Audit", icon: ShieldCheck },
  { key: "architecture", label: "Architecture", icon: Network },
  { key: "future", label: "Future Capabilities", icon: Rocket },
];

// AI is an optional developer preview, not part of the primary flow.
const PREVIEW: NavItem[] = [
  { key: "copilot", label: "AI Assistant", icon: Sparkles, badge: "Preview" },
  { key: "policies", label: "HR Policies", icon: FileText },
];

function NavButton({
  item,
  active,
  onNavigate,
  muted,
}: {
  item: NavItem;
  active: PageKey;
  onNavigate: (k: PageKey) => void;
  muted?: boolean;
}) {
  const Icon = item.icon;
  return (
    <button
      onClick={() => onNavigate(item.key)}
      className={cn(
        "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150",
        active === item.key
          ? "bg-accent text-accent-foreground"
          : muted
            ? "text-muted-foreground/70 hover:bg-muted hover:text-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="h-4 w-4" />
      <span className="flex-1 text-left">{item.label}</span>
      {item.badge && (
        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
          {item.badge}
        </span>
      )}
    </button>
  );
}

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
        {PRIMARY.map((item) => (
          <NavButton key={item.key} item={item} active={active} onNavigate={onNavigate} />
        ))}

        {SHOW_AI_PREVIEW && (
          <>
            <div className="flex items-center gap-1.5 px-3 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60">
              <FlaskRound className="h-3 w-3" />
              Developer Preview
            </div>
            {PREVIEW.map((item) => (
              <NavButton key={item.key} item={item} active={active} onNavigate={onNavigate} muted />
            ))}
          </>
        )}
      </nav>

      <div className="border-t p-4">
        <div className="rounded-md bg-muted px-3 py-2.5 text-xs text-muted-foreground">
          Governed workforce analytics · AI on the roadmap
        </div>
      </div>
    </aside>
  );
}
