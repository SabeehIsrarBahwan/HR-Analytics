import { useCallback, useEffect, useMemo, useState } from "react";
import { Lock, UserRound } from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import { formatCurrency } from "@/lib/utils";
import type { DashboardConfig, DashboardData, Filters, MetricKey } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ChartCard } from "@/components/dashboard/ChartCard";
import { ExecSummaryCards } from "@/components/dashboard/ExecSummaryCards";
import { FilterBar } from "@/components/dashboard/FilterBar";
import { GovernanceNotice } from "@/components/dashboard/GovernanceNotice";
import { OpenVacanciesCard } from "@/components/dashboard/OpenVacanciesCard";
import { HealthGauge } from "@/components/dashboard/HealthGauge";
import { RecommendationsPanel } from "@/components/dashboard/RecommendationsPanel";
import { PeriodComparison } from "@/components/dashboard/PeriodComparison";
import { ExplainPanel } from "@/components/dashboard/ExplainPanel";
import {
  AttritionChart,
  ComparisonBarChart,
  DistributionChart,
  DonutChart,
  ForecastChart,
  HeadcountTrendChart,
  HiringFunnelChart,
} from "@/components/charts/Charts";

const DIM_TITLE: Record<string, string> = {
  country: "Country",
  business_unit: "Business Unit",
  team: "Team",
};

const ROLE_LABEL: Record<string, string> = {
  executive: "Executive",
  hr: "HR",
  manager: "Manager",
  hr_admin: "HR Admin",
  employee: "Employee",
};

export function DashboardPage() {
  const { current } = useSession();
  const [config, setConfig] = useState<DashboardConfig | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [filters, setFilters] = useState<Filters>({});
  const [explain, setExplain] = useState<MetricKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load role config whenever the persona changes; reset drill filters.
  useEffect(() => {
    if (!current) return;
    setConfig(null);
    setData(null);
    setFilters({});
    api
      .dashboardConfig(current.employee_id, current.role)
      .then(setConfig)
      .catch((e) => setError(e.message));
  }, [current]);

  // Load (re-load) the summary whenever filters change.
  useEffect(() => {
    if (!current || !config) return;
    api
      .dashboardSummary(current.employee_id, current.role, filters)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [current, config, filters]);

  const drilldownDims = (config?.drilldown_dims ?? []) as (keyof Filters)[];

  // Setting a dimension clears everything deeper in the drill order.
  const setFilter = useCallback(
    (dim: keyof Filters, value: string | undefined) => {
      setFilters((prev) => {
        const next: Filters = { ...prev };
        if (value) next[dim] = value;
        else delete next[dim];
        drilldownDims.slice(drilldownDims.indexOf(dim) + 1).forEach((d) => delete next[d]);
        return next;
      });
    },
    [drilldownDims],
  );

  const clearFilters = useCallback(() => setFilters({}), []);

  // The next dimension the user can drill into (first unset dim in order).
  const activeDrillDim = useMemo(
    () => drilldownDims.find((d) => !filters[d]),
    [drilldownDims, filters],
  );

  if (error) return <div className="p-6 text-sm text-destructive">Failed to load dashboard: {error}</div>;

  if (!config || !data) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-9 w-full" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-[104px]" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-72" />
          <Skeleton className="h-72 lg:col-span-2" />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  const perms = data.permissions;
  const distKey = (activeDrillDim ? `by_${activeDrillDim}` : "by_team") as "by_country" | "by_business_unit" | "by_team";
  const distData = data[distKey];
  const distTitle = activeDrillDim ? `Headcount by ${DIM_TITLE[activeDrillDim]}` : "Headcount by Team";
  const canDrill = !!activeDrillDim && activeDrillDim !== "team" ? activeDrillDim : activeDrillDim === "team" ? "team" : undefined;

  return (
    <div className="p-6 space-y-6">
      <FilterBar
        config={config}
        filters={filters}
        onSet={setFilter}
        onClear={clearFilters}
        leading={
          <div
            className="flex items-center gap-2 rounded-md border bg-background px-2.5 py-1.5"
            title="Signed-in user (placeholder — driven by SSO/login in production)"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10">
              <UserRound className="h-3.5 w-3.5 text-primary" />
            </span>
            <span className="text-sm font-medium leading-tight">{current?.name ?? "—"}</span>
            {current && (
              <span className="text-[11px] text-muted-foreground">{ROLE_LABEL[current.role] ?? current.role}</span>
            )}
          </div>
        }
      />

      <GovernanceNotice config={config} data={data} />

      <ExecSummaryCards data={data} previousPeriod={config.previous_period} onExplain={setExplain} />

      {/* Open vacancies — visible only to roles that receive vacancy alerts */}
      <OpenVacanciesCard />

      {/* Health + recommendations + period comparison (governed by role) */}
      <div className="grid gap-6 lg:grid-cols-3">
        {perms.health && data.workforce_health ? (
          <HealthGauge health={data.workforce_health} onExplain={() => setExplain("workforce_health")} />
        ) : (
          <ChartCard title="Headcount Trend" description="Rolling 12 months (scaled to selection)">
            <HeadcountTrendChart data={data.headcount_trend} />
          </ChartCard>
        )}
        <div className="lg:col-span-2">
          {perms.recommendations && data.recommendations ? (
            <RecommendationsPanel recommendations={data.recommendations} />
          ) : (
            <ChartCard title="Headcount Trend" description="Rolling 12-month actual (scaled to selection)">
              <HeadcountTrendChart data={data.headcount_trend} />
            </ChartCard>
          )}
        </div>
      </div>

      {/* If health shown above, show trend on its own row too for context */}
      {perms.health && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <ChartCard title="Headcount Trend" description="Rolling 12 months (scaled to current selection)">
              <HeadcountTrendChart data={data.headcount_trend} />
            </ChartCard>
          </div>
          <PeriodComparison snapshots={data.period_snapshots} />
        </div>
      )}

      {/* Primary drill-down distribution + secondary breakdowns */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title={distTitle}
          description={canDrill && canDrill !== "team" ? "Click a bar to drill down" : "Lowest level of the hierarchy"}
          action={<Badge variant="outline">{data.applied_filters.team ? "Team" : data.applied_filters.business_unit ? "BU" : data.applied_filters.country ? "Country" : "Org"} view</Badge>}
        >
          <DistributionChart
            data={distData}
            onSelect={canDrill && canDrill !== "team" ? (label) => setFilter(activeDrillDim!, label) : undefined}
          />
        </ChartCard>

        {perms.attrition && data.attrition ? (
          <ChartCard title="Attrition by Business Unit" description="Regrettable vs non-regrettable (YTD) · click to cross-filter">
            <AttritionChart
              data={data.attrition.by_business_unit.map((b) => ({
                business_unit: b.label,
                regrettable: b.regrettable,
                non_regrettable: b.non_regrettable,
              }))}
              onSelect={
                drilldownDims.includes("business_unit") && !filters.business_unit
                  ? (label) => setFilter("business_unit", label)
                  : undefined
              }
            />
          </ChartCard>
        ) : (
          <ChartCard title="Headcount by Grade" description="Distribution across grade bands">
            <ComparisonBarChart data={data.by_grade.map((g) => ({ label: g.grade.split(" - ")[0], value: g.current }))} valueName="Headcount" />
          </ChartCard>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {perms.pipeline && data.hiring_pipeline && (
          <ChartCard title="Hiring Pipeline" description={`${data.hiring_pipeline.total_in_pipeline} candidates in flight`}>
            <HiringFunnelChart data={data.hiring_pipeline.stages} />
          </ChartCard>
        )}
        <ChartCard title="Headcount by Grade" description="Grade band distribution">
          <ComparisonBarChart data={data.by_grade.map((g) => ({ label: g.grade.split(" - ")[0], value: g.current }))} valueName="Headcount" />
        </ChartCard>
        <ChartCard title="Workforce Composition" description="FTE vs EOR">
          <DonutChart data={data.by_category.map((c) => ({ label: c.category, value: c.current }))} />
        </ChartCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <StaffingGapsCard data={data} />
        <div className="lg:col-span-2">
          {perms.financials && data.budget ? (
            <ChartCard title="Budget vs Committed Spend" description="FY2026 workforce budget">
              <BudgetBars data={data} />
            </ChartCard>
          ) : (
            <LockedCard title="Budget Utilization" note="Financial data is restricted to Executive and HR roles." />
          )}
        </div>
      </div>

      {perms.forecast && data.hiring_forecast && (
        <ChartCard title="Hiring Forecast" description="Quarterly planned hires and projected headcount">
          <ForecastChart data={data.hiring_forecast} />
        </ChartCard>
      )}

      {explain && (
        <ExplainPanel
          metric={explain}
          filters={filters}
          trend={data.kpis[explain]}
          recommendations={data.recommendations ?? []}
          onClose={() => setExplain(null)}
        />
      )}
    </div>
  );
}

function StaffingGapsCard({ data }: { data: DashboardData }) {
  const gaps = data.staffing_gaps.by_business_unit;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Staffing Gaps</CardTitle>
      </CardHeader>
      <CardContent>
        {gaps.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No gaps in the current selection.</p>
        ) : (
          <div className="space-y-2.5">
            {gaps.map((g) => {
              const pct = (g.current / g.approved) * 100;
              return (
                <div key={g.business_unit}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="truncate">{g.business_unit}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {g.current}/{g.approved} · <span className="text-warning">-{g.gap}</span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function BudgetBars({ data }: { data: DashboardData }) {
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
          <div className="mb-1 flex items-center justify-between text-sm">
            <span>{it.label}</span>
            <span className="font-medium tabular-nums">{formatCurrency(it.value)}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-muted">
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

function LockedCard({ title, note }: { title: string; note: string }) {
  return (
    <Card className="h-full border-dashed">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {title}
          <Badge variant="secondary" className="gap-1">
            <Lock className="h-3 w-3" /> Restricted
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center justify-center py-10 text-center text-sm text-muted-foreground">
          <Lock className="mb-2 h-6 w-6" />
          {note}
          <br />
          Enforced server-side — the data is never sent to unauthorized roles.
        </div>
      </CardContent>
    </Card>
  );
}
