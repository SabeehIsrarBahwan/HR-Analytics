import type { DashboardData } from "@/types";
import { ChartCard } from "@/components/dashboard/ChartCard";
import { HeadcountTrendChart } from "@/components/charts/Charts";

export type Granularity = "monthly" | "quarterly" | "yearly";

const DESC: Record<Granularity, string> = {
  monthly: "Rolling 12 months (scaled to current selection)",
  quarterly: "By fiscal quarter (scaled to current selection)",
  yearly: "By fiscal year (scaled to current selection)",
};

/**
 * Headcount trend driven by the global Period filter (monthly / quarterly /
 * yearly). Monthly uses the rolling 12-month series; quarterly uses the period
 * snapshots; yearly averages snapshots per fiscal year. All are scaled to the
 * current selection so switching granularity stays consistent.
 */
export function HeadcountTrendCard({ data, granularity }: { data: DashboardData; granularity: Granularity }) {
  const monthly = data.headcount_trend;
  const periods = data.period_snapshots;
  const lastMonthly = monthly[monthly.length - 1]?.headcount ?? 0;
  const lastPeriodOrg = periods[periods.length - 1]?.current_headcount ?? lastMonthly;
  const share = lastPeriodOrg ? lastMonthly / lastPeriodOrg : 1;

  let series: { month: string; headcount: number }[];
  if (granularity === "monthly") {
    series = monthly;
  } else if (granularity === "quarterly") {
    series = periods.map((p) => ({ month: p.period, headcount: Math.round(p.current_headcount * share) }));
  } else {
    // Yearly: average the snapshots within each fiscal year (e.g. "FY25 Q3" -> "FY25").
    const byYear = new Map<string, number[]>();
    periods.forEach((p) => {
      const fy = p.period.split(" ")[0];
      byYear.set(fy, [...(byYear.get(fy) ?? []), p.current_headcount]);
    });
    series = [...byYear.entries()].map(([fy, vals]) => ({
      month: fy,
      headcount: Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * share),
    }));
  }

  return (
    <ChartCard title="Headcount Trend" description={DESC[granularity]}>
      <HeadcountTrendChart data={series} />
    </ChartCard>
  );
}
