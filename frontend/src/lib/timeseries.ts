export type Granularity = "monthly" | "quarterly" | "yearly";
export type YearFilter = "all" | number;

type Agg = "last" | "sum" | "avg";

interface MonthPoint {
  month: string; // "YYYY-MM"
  [key: string]: number | string;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function yearOf(month: string): number {
  return Number(month.slice(0, 4));
}
function monthOf(month: string): number {
  return Number(month.slice(5, 7));
}

/**
 * Bucket a calendar monthly series by year filter + granularity.
 * `keys` maps each numeric field to how it aggregates within a bucket:
 *   - "last": end-of-period level (headcount, open positions)
 *   - "sum":  flow over the period (hires)
 *   - "avg":  average over the period
 * Returns rows shaped { label, ...keys } (label is the x-axis category).
 */
export function bucketSeries<T extends MonthPoint>(
  points: T[],
  year: YearFilter,
  granularity: Granularity,
  keys: Record<string, Agg>,
): Array<Record<string, number | string>> {
  const filtered = year === "all" ? points : points.filter((p) => yearOf(p.month) === year);

  const groups = new Map<string, T[]>();
  const order: string[] = [];
  for (const p of filtered) {
    let label: string;
    if (granularity === "monthly") label = `${MONTHS[monthOf(p.month) - 1]} '${p.month.slice(2, 4)}`;
    else if (granularity === "quarterly") label = `${yearOf(p.month)} Q${Math.floor((monthOf(p.month) - 1) / 3) + 1}`;
    else label = `${yearOf(p.month)}`;
    if (!groups.has(label)) {
      groups.set(label, []);
      order.push(label);
    }
    groups.get(label)!.push(p);
  }

  return order.map((label) => {
    const rows = groups.get(label)!;
    const out: Record<string, number | string> = { label };
    for (const [key, agg] of Object.entries(keys)) {
      const vals = rows.map((r) => Number(r[key]));
      if (agg === "sum") out[key] = vals.reduce((s, v) => s + v, 0);
      else if (agg === "avg") out[key] = Math.round(vals.reduce((s, v) => s + v, 0) / vals.length);
      else out[key] = vals[vals.length - 1]; // last
    }
    return out;
  });
}
