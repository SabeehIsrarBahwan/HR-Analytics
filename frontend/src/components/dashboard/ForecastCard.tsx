import type { DashboardData } from "@/types";
import type { Granularity } from "@/components/dashboard/HeadcountTrendCard";
import { ChartCard } from "@/components/dashboard/ChartCard";
import { ForecastChart } from "@/components/charts/Charts";

type Forecast = NonNullable<DashboardData["hiring_forecast"]>;

/**
 * Hiring plan: headcount before vs after each period's hiring (the gap is the
 * hires added). Responds to the global Period filter:
 *  - quarterly / monthly: one point per quarter (monthly plan isn't modelled, so
 *    it falls back to quarterly)
 *  - yearly: rolled up per fiscal year (start-of-year vs end-of-year headcount)
 */
export function ForecastCard({ forecast, granularity }: { forecast: Forecast; granularity: Granularity }) {
  let rows: { quarter: string; current_headcount: number; projected_headcount: number; delta: number }[];

  if (granularity === "yearly") {
    const byFy = new Map<string, Forecast>();
    forecast.forEach((f) => {
      const fy = f.quarter.split(" ")[0];
      byFy.set(fy, [...(byFy.get(fy) ?? []), f]);
    });
    rows = [...byFy.entries()].map(([fy, items]) => {
      const first = items[0];
      const last = items[items.length - 1];
      const current = first.projected_headcount - first.planned_hires; // start-of-year headcount
      const projected = last.projected_headcount; // end-of-year headcount
      return { quarter: fy, current_headcount: current, projected_headcount: projected, delta: projected - current };
    });
  } else {
    rows = forecast.map((f) => ({
      quarter: f.quarter,
      current_headcount: f.projected_headcount - f.planned_hires, // headcount before the period's hires
      projected_headcount: f.projected_headcount,
      delta: f.planned_hires, // hires added = projected − current
    }));
  }

  const unit = granularity === "yearly" ? "year" : "quarter";
  return (
    <ChartCard
      title={granularity === "yearly" ? "Projected Hires by Year" : "Projected Hires by Quarter"}
      description={`Current vs projected headcount per ${unit}; delta = hires added`}
    >
      <ForecastChart data={rows} />
    </ChartCard>
  );
}
