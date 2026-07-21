import type { ReactNode } from "react";
import { ChevronRight, Filter, RotateCcw, Home, CalendarClock, CalendarRange } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DashboardConfig, Filters } from "@/types";
import type { Granularity, YearFilter } from "@/lib/timeseries";

const DIM_LABELS_PLURAL: Record<string, string> = {
  country: "Countries",
  business_unit: "Business Units",
  team: "Teams",
};

const GRANULARITIES: Granularity[] = ["monthly", "quarterly", "yearly"];
const YEARS: number[] = [2026, 2025, 2024]; // 2024 → current year

export function FilterBar({
  config,
  filters,
  onSet,
  onClear,
  leading,
  granularity,
  onGranularity,
  year,
  onYear,
}: {
  config: DashboardConfig;
  filters: Filters;
  onSet: (dim: keyof Filters, value: string | undefined) => void;
  onClear: () => void;
  leading?: ReactNode;
  granularity?: Granularity;
  onGranularity?: (g: Granularity) => void;
  year?: YearFilter;
  onYear?: (y: YearFilter) => void;
}) {
  const dims = config.drilldown_dims as (keyof Filters)[];
  const hasFilters = Object.values(filters).some(Boolean);

  // Breadcrumb from the active drill path (dims in configured order).
  const crumbs: { dim: keyof Filters; value: string }[] = [];
  for (const d of dims) {
    if (filters[d]) crumbs.push({ dim: d, value: filters[d]! });
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card px-4 py-2.5">
      {leading}
      <div className="flex items-center gap-1.5 text-sm">
        <button
          onClick={onClear}
          className="flex items-center gap-1 rounded px-1.5 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Home className="h-3.5 w-3.5" />
          {config.scope_business_unit ?? "Organization"}
        </button>
        {crumbs.map((c, i) => (
          <span key={c.dim} className="flex items-center gap-1.5">
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" />
            <button
              onClick={() => {
                // Clicking a crumb clears everything deeper than it.
                dims.slice(dims.indexOf(c.dim) + 1).forEach((d) => onSet(d, undefined));
              }}
              className={
                "rounded px-1.5 py-0.5 " +
                (i === crumbs.length - 1 ? "font-medium" : "text-muted-foreground hover:bg-muted hover:text-foreground")
              }
            >
              {c.value}
            </button>
          </span>
        ))}
      </div>

      <div className="ml-auto flex flex-wrap items-center gap-2">
        <Filter className="h-3.5 w-3.5 text-muted-foreground" />
        {dims.map((dim) => (
          <select
            key={dim}
            value={filters[dim] ?? ""}
            onChange={(e) => onSet(dim, e.target.value || undefined)}
            className="rounded-md border bg-background px-2 py-1 text-xs outline-none"
          >
            <option value="">All {DIM_LABELS_PLURAL[dim]}</option>
            {config.filter_options[dim].map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        ))}
        {hasFilters && (
          <Button variant="outline" size="sm" onClick={onClear} title="Reset drill-down / cross-filter">
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
        )}

        {year !== undefined && onYear && (
          <>
            <div className="mx-1 h-5 w-px bg-border" />
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <CalendarRange className="h-3.5 w-3.5" /> Year
            </span>
            <select
              value={String(year)}
              onChange={(e) => onYear(e.target.value === "all" ? "all" : Number(e.target.value))}
              className="rounded-md border bg-background px-2 py-1 text-xs outline-none"
            >
              <option value="all">All (2024–now)</option>
              {YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </>
        )}

        {granularity && onGranularity && (
          <>
            <div className="mx-1 h-5 w-px bg-border" />
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <CalendarClock className="h-3.5 w-3.5" /> Period
            </span>
            <div className="flex rounded-md border p-0.5 text-xs">
              {GRANULARITIES.map((g) => (
                <button
                  key={g}
                  onClick={() => onGranularity(g)}
                  className={cn(
                    "rounded px-2 py-0.5 capitalize transition-colors",
                    granularity === g ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {g}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
