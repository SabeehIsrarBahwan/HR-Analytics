import { Users, CheckCircle2, TrendingUp, Briefcase, LogOut, Wallet } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatNumber } from "@/lib/utils";
import type { Kpis } from "@/types";

const CARD_DEFS: {
  key: keyof Kpis;
  label: string;
  icon: typeof Users;
  fmt: (v: number) => string;
  hint?: string;
}[] = [
  { key: "current_headcount", label: "Current Headcount", icon: Users, fmt: formatNumber },
  { key: "board_approved_headcount", label: "Board Approved", icon: CheckCircle2, fmt: formatNumber },
  { key: "projected_headcount", label: "Projected (FY-end)", icon: TrendingUp, fmt: formatNumber },
  { key: "open_roles", label: "Open Roles", icon: Briefcase, fmt: formatNumber },
  { key: "attrition_pct", label: "Attrition (annualized)", icon: LogOut, fmt: (v) => `${v}%` },
  { key: "budget_utilization_pct", label: "Budget Utilization", icon: Wallet, fmt: (v) => `${v}%` },
];

export function KpiCards({ kpis }: { kpis: Kpis }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
      {CARD_DEFS.map(({ key, label, icon: Icon, fmt }) => (
        <Card key={key}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">{label}</span>
              <Icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">{fmt(kpis[key])}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
