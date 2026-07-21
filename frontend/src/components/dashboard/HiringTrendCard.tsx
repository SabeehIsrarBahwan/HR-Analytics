import type { DashboardData } from "@/types";
import { bucketSeries, type Granularity, type YearFilter } from "@/lib/timeseries";
import { ChartCard } from "@/components/dashboard/ChartCard";
import { HiringVsOpenChart } from "@/components/charts/Charts";

/**
 * Hiring vs Open Positions trend. Hires are summed within each period (a flow);
 * open positions are the end-of-period level. Driven by the Year + Period
 * filters, computed from the calendar monthly series.
 */
export function HiringTrendCard({
  data,
  granularity,
  year,
}: {
  data: DashboardData;
  granularity: Granularity;
  year: YearFilter;
}) {
  const rows = bucketSeries(data.monthly_series, year, granularity, {
    hires: "sum",
    open_positions: "last",
  });
  const yearNote = year === "all" ? "2024–2026" : String(year);

  return (
    <ChartCard title="Hiring vs Open Positions" description={`Hires (per ${granularity === "monthly" ? "month" : granularity === "quarterly" ? "quarter" : "year"}) vs open positions · ${yearNote}`}>
      <HiringVsOpenChart data={rows.map((r) => ({ label: String(r.label), hires: Number(r.hires), open_positions: Number(r.open_positions) }))} />
    </ChartCard>
  );
}
