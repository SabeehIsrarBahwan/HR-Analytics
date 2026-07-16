import { useEffect, useState } from "react";
import { Lock, Briefcase } from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import { formatCurrency } from "@/lib/utils";
import type { DashboardSummary } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCards } from "@/components/dashboard/KpiCards";
import { ChartCard } from "@/components/dashboard/ChartCard";
import { InsightsPanel } from "@/components/dashboard/InsightsPanel";
import {
  AttritionChart,
  ComparisonBarChart,
  DonutChart,
  ForecastChart,
  HeadcountTrendChart,
  HiringFunnelChart,
} from "@/components/charts/Charts";

export function DashboardPage() {
  const { current } = useSession();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!current) return;
    setData(null);
    setError(null);
    api
      .dashboardSummary(current.employee_id, current.role)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [current]);

  if (error) {
    return <div className="p-6 text-sm text-destructive">Failed to load dashboard: {error}</div>;
  }

  if (!data) {
    return (
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <div className="grid lg:grid-cols-2 gap-4">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  const buByCurrentApproved = data.headcount_by_business_unit.map((r) => ({
    label: r.business_unit.replace(/\s*\(.*\)/, ""),
    value: r.current,
    compare: r.approved,
  }));
  const byGrade = data.headcount_by_grade.map((r) => ({ label: r.grade.split(" - ")[0], value: r.current }));
  const byCountry = data.headcount_by_country.map((r) => ({ label: r.country, value: r.current, compare: r.approved }));
  const byCategory = data.headcount_by_category.map((r) => ({ label: r.category, value: r.current }));

  return (
    <div className="p-6 space-y-6">
      <KpiCards kpis={data.kpis} />

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <ChartCard title="Headcount Trend" description="Rolling 12-month actual headcount">
            <HeadcountTrendChart data={data.headcount_trend} />
          </ChartCard>
        </div>
        <InsightsPanel summary={data} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <ChartCard title="Headcount by Business Unit" description="Current vs board-approved">
          <ComparisonBarChart data={buByCurrentApproved} />
        </ChartCard>
        <ChartCard title="Headcount by Country" description="Current vs approved across regions">
          <ComparisonBarChart data={byCountry} />
        </ChartCard>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <ChartCard title="Hiring Pipeline" description={`${data.hiring_pipeline.total_in_pipeline} candidates in flight`}>
          <HiringFunnelChart data={data.hiring_pipeline.stages} />
        </ChartCard>
        <ChartCard title="Headcount by Grade" description="Distribution across grade bands">
          <ComparisonBarChart data={byGrade} valueName="Headcount" />
        </ChartCard>
        <ChartCard title="Workforce Composition" description="FTE vs EOR">
          <DonutChart data={byCategory} />
        </ChartCard>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <OpenRolesCard data={data} />
        <div className="lg:col-span-2">
          <StaffingGapsCard data={data} />
        </div>
      </div>

      {/* hr_admin-only sections. The backend omits this data entirely for
          non-admins, so these render a locked placeholder rather than empty
          charts. */}
      <div className="grid lg:grid-cols-2 gap-6">
        {data.attrition ? (
          <ChartCard title="Attrition by Business Unit" description="Regrettable vs non-regrettable exits (YTD)">
            <AttritionChart data={data.attrition.by_business_unit} />
          </ChartCard>
        ) : (
          <LockedCard title="Attrition Breakdown" />
        )}

        {data.budget ? (
          <ChartCard title="Budget vs Committed Spend" description="FY2026 workforce budget">
            <BudgetBars data={data} />
          </ChartCard>
        ) : (
          <LockedCard title="Budget Utilization" />
        )}
      </div>

      {data.hiring_forecast && (
        <ChartCard title="Hiring Forecast" description="Quarterly planned hires and projected headcount">
          <ForecastChart data={data.hiring_forecast} />
        </ChartCard>
      )}
    </div>
  );
}

function OpenRolesCard({ data }: { data: DashboardSummary }) {
  const r = data.open_roles;
  const rows = [
    { label: "Posted", value: r.posted },
    { label: "Not posted", value: r.not_posted },
    { label: "Backfill", value: r.backfill },
    { label: "New headcount", value: r.new_headcount },
  ];
  return (
    <Card>
      <CardHeader className="flex-row items-center gap-2 space-y-0">
        <Briefcase className="h-4 w-4 text-muted-foreground" />
        <CardTitle className="text-base">Open Roles</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-semibold tabular-nums">{r.total}</div>
        <div className="mt-4 space-y-2">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">{row.label}</span>
              <span className="font-medium tabular-nums">{row.value}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function StaffingGapsCard({ data }: { data: DashboardSummary }) {
  const gaps = data.staffing_gaps.by_business_unit;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Staffing Gaps by Business Unit</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2.5">
          {gaps.map((g) => {
            const pct = (g.current / g.approved) * 100;
            return (
              <div key={g.business_unit}>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span>{g.business_unit}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {g.current}/{g.approved} · <span className="text-warning">-{g.gap}</span>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function BudgetBars({ data }: { data: DashboardSummary }) {
  const b = data.budget!;
  const items = [
    { label: "Original budget", value: b.original_budget, tone: "bg-secondary" },
    { label: "Total (incl. additional)", value: b.total_budget, tone: "bg-primary/40" },
    { label: "Committed spend", value: b.committed_spend, tone: "bg-primary" },
  ];
  const max = b.total_budget;
  return (
    <div className="space-y-4 pt-2">
      {items.map((it) => (
        <div key={it.label}>
          <div className="flex items-center justify-between text-sm mb-1">
            <span>{it.label}</span>
            <span className="font-medium tabular-nums">{formatCurrency(it.value)}</span>
          </div>
          <div className="h-3 rounded-full bg-muted overflow-hidden">
            <div className={`h-full rounded-full ${it.tone}`} style={{ width: `${(it.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
      <div className="flex gap-4 pt-2 text-sm text-muted-foreground">
        <span>Avg / FTE: <span className="font-medium text-foreground">{formatCurrency(b.average_fully_loaded_cost_per_fte)}</span></span>
        <span>Avg / EOR: <span className="font-medium text-foreground">{formatCurrency(b.average_cost_per_eor)}</span></span>
      </div>
    </div>
  );
}

function LockedCard({ title }: { title: string }) {
  return (
    <Card className="border-dashed">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          {title}
          <Badge variant="secondary" className="gap-1">
            <Lock className="h-3 w-3" /> HR Admin
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center justify-center py-10 text-center text-sm text-muted-foreground">
          <Lock className="h-6 w-6 mb-2" />
          This section contains sensitive workforce data and is restricted to the HR Admin role.
          <br />
          Switch the session (top-right) to an HR Admin to view it.
        </div>
      </CardContent>
    </Card>
  );
}
