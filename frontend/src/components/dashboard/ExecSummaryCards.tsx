import { ArrowUp, ArrowDown, Minus, Info, Users, Briefcase, LogOut, PieChart, Wallet } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn, formatNumber } from "@/lib/utils";
import { METRIC_COPY } from "@/lib/metricCopy";
import type { DashboardData, KpiMetric, MetricKey } from "@/types";

interface CardDef {
  key: MetricKey;
  label: string;
  icon: typeof Users;
  fmt: (v: number) => string;
  requires?: "attrition" | "financials";
}

const CARDS: CardDef[] = [
  { key: "current_headcount", label: "Current Headcount", icon: Users, fmt: formatNumber },
  { key: "open_roles", label: "Open Positions", icon: Briefcase, fmt: formatNumber },
  { key: "vacancy_rate_pct", label: "Open Position Rate", icon: PieChart, fmt: (v) => `${v}%` },
  { key: "annualized_attrition_pct", label: "Turnover", icon: LogOut, fmt: (v) => `${v}%`, requires: "attrition" },
  { key: "budget_utilization_pct", label: "Budget Utilization", icon: Wallet, fmt: (v) => `${v}%`, requires: "financials" },
];

function TrendPill({ m }: { m: KpiMetric }) {
  const Icon = m.trend === "flat" ? Minus : m.value >= m.previous ? ArrowUp : ArrowDown;
  const tone =
    m.trend === "improving"
      ? "text-success"
      : m.trend === "worsening"
        ? "text-destructive"
        : "text-muted-foreground";
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", tone)}>
      <Icon className="h-3 w-3" />
      {Math.abs(m.change_pct)}%
    </span>
  );
}

export function ExecSummaryCards({
  data,
  previousPeriod,
  onExplain,
}: {
  data: DashboardData;
  previousPeriod: string;
  onExplain: (metric: MetricKey) => void;
}) {
  const cards = CARDS.filter((c) => !c.requires || data.permissions[c.requires]);
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
      {cards.map(({ key, label, icon: Icon, fmt }, i) => {
        const m = data.kpis[key];
        if (!m) return null;
        return (
          <Card
            key={key}
            onClick={() => onExplain(key)}
            style={{ animationDelay: `${i * 40}ms` }}
            className="group relative cursor-pointer animate-fade-in-up overflow-visible transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">{label}</span>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="mt-2 text-2xl font-semibold tabular-nums">{fmt(m.value)}</div>
              <div className="mt-1 flex items-center gap-1.5">
                <TrendPill m={m} />
                <span className="text-[11px] text-muted-foreground">vs {previousPeriod}</span>
              </div>
              <Info className="absolute right-3 bottom-3 h-3.5 w-3.5 text-muted-foreground/0 transition-colors group-hover:text-muted-foreground/60" />

              {/* Contextual business explanation on hover */}
              <div className="pointer-events-none absolute left-0 top-full z-30 mt-2 w-64 translate-y-1 rounded-lg border bg-card p-3 text-xs leading-snug text-muted-foreground opacity-0 shadow-lg transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100">
                <span className="font-medium text-foreground">{label}. </span>
                {METRIC_COPY[key]?.short}
                <span className="mt-1.5 block text-[11px] text-primary">Click for full detail →</span>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
