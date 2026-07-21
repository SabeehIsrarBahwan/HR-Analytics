import type { DashboardData } from "@/types";
import { bucketSeries, type Granularity, type YearFilter } from "@/lib/timeseries";
import { ChartCard } from "@/components/dashboard/ChartCard";
import { HeadcountTrendChart } from "@/components/charts/Charts";

export type { Granularity } from "@/lib/timeseries";

const DESC: Record<Granularity, string> = {
  monthly: "Headcount by month",
  quarterly: "Headcount by calendar quarter",
  yearly: "Headcount by year",
};

/**
 * Headcount trend driven by the global Year + Period filters, computed from the
 * calendar monthly series (headcount = end-of-period level). Scaled to the
 * current selection server-side.
 */
export function HeadcountTrendCard({
  data,
  granularity,
  year,
}: {
  data: DashboardData;
  granularity: Granularity;
  year: YearFilter;
}) {
  const rows = bucketSeries(data.monthly_series, year, granularity, { headcount: "last" });
  const series = rows.map((r) => ({ month: String(r.label), headcount: Number(r.headcount) }));
  const yearNote = year === "all" ? "2024–2026" : String(year);

  return (
    <ChartCard title="Headcount Trend" description={`${DESC[granularity]} · ${yearNote} (scaled to current selection)`}>
      <HeadcountTrendChart data={series} />
    </ChartCard>
  );
}
