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
  let rows: { quarter: string; pre_hiring: number; post_hiring: number }[];

  if (granularity === "yearly") {
    const byFy = new Map<string, Forecast>();
    forecast.forEach((f) => {
      const fy = f.quarter.split(" ")[0];
      byFy.set(fy, [...(byFy.get(fy) ?? []), f]);
    });
    rows = [...byFy.entries()].map(([fy, items]) => {
      const first = items[0];
      const last = items[items.length - 1];
      return {
        quarter: fy,
        pre_hiring: first.projected_headcount - first.planned_hires, // start-of-year headcount
        post_hiring: last.projected_headcount, // end-of-year headcount
      };
    });
  } else {
    rows = forecast.map((f) => ({
      quarter: f.quarter,
      pre_hiring: f.projected_headcount - f.planned_hires,
      post_hiring: f.projected_headcount,
    }));
  }

  const desc =
    granularity === "yearly"
      ? "Headcount before vs after each fiscal year's hiring — the gap is hires added"
      : "Headcount before vs after each quarter's hiring — the gap is hires added";

  return (
    <ChartCard title={granularity === "yearly" ? "Projected Hires by Year" : "Projected Hires by Quarter"} description={desc}>
      <ForecastChart data={rows} />
    </ChartCard>
  );
}
