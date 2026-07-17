import { ShieldCheck, EyeOff, Building2 } from "lucide-react";
import type { DashboardConfig, DashboardData } from "@/types";

const SECTION_LABELS: { key: keyof DashboardData["permissions"]; label: string }[] = [
  { key: "financials", label: "Budget & financials" },
  { key: "forecast", label: "Hiring forecast" },
  { key: "attrition", label: "Attrition detail" },
  { key: "health", label: "Workforce Health" },
  { key: "recommendations", label: "Recommendations" },
];

/**
 * Makes governance visible: shows the data scope this role is restricted to and
 * exactly which sections were withheld — reinforcing that the platform enforces
 * access server-side (the withheld data was never sent to the browser).
 */
export function GovernanceNotice({ config, data }: { config: DashboardConfig; data: DashboardData }) {
  const scoped = !!config.scope_business_unit;
  const hidden = SECTION_LABELS.filter((s) => !data.permissions[s.key]).map((s) => s.label);

  // Fully-privileged, org-wide roles: a slim confirmation bar.
  if (!scoped && hidden.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-success/30 bg-success/5 px-4 py-2 text-xs text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 text-success" />
        <span>
          <span className="font-medium text-foreground">{config.persona}</span> · full organization access.
          Role-based access is enforced server-side.
        </span>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-warning/30 bg-warning/5 px-4 py-3">
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
        <div className="text-sm">
          <div className="font-medium">
            Governance applied for the <span className="text-warning">{config.persona}</span> role
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            {scoped && (
              <span className="inline-flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5" />
                Scoped to <span className="font-medium text-foreground">{config.scope_business_unit}</span> only
              </span>
            )}
            {hidden.length > 0 && (
              <span className="inline-flex items-center gap-1">
                <EyeOff className="h-3.5 w-3.5" />
                Withheld: <span className="font-medium text-foreground">{hidden.join(", ")}</span>
              </span>
            )}
          </div>
          <div className="mt-1.5 text-[11px] text-muted-foreground/70">
            Enforced server-side — withheld data is never sent to the browser, not just hidden in the UI.
          </div>
        </div>
      </div>
    </div>
  );
}
