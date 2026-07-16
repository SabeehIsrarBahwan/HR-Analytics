import { useState } from "react";
import { ArrowUp, ArrowDown, Minus, CalendarRange } from "lucide-react";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useChartTheme } from "@/components/charts/chartTheme";
import type { PeriodSnapshot } from "@/types";

type MetricId = "current_headcount" | "annualized_attrition_pct" | "open_roles" | "budget_utilization_pct";

const METRICS: { id: MetricId; label: string; fmt: (v: number) => string; downGood: boolean }[] = [
  { id: "current_headcount", label: "Headcount", fmt: (v) => v.toLocaleString(), downGood: false },
  { id: "annualized_attrition_pct", label: "Attrition", fmt: (v) => `${v}%`, downGood: true },
  { id: "open_roles", label: "Open Roles", fmt: (v) => `${v}`, downGood: true },
  { id: "budget_utilization_pct", label: "Budget Util.", fmt: (v) => `${v}%`, downGood: false },
];

export function PeriodComparison({ snapshots }: { snapshots: PeriodSnapshot[] }) {
  const t = useChartTheme();
  const current = snapshots[snapshots.length - 1];
  const [baselineIdx, setBaselineIdx] = useState(0);
  const [metric, setMetric] = useState<MetricId>("current_headcount");
  const baseline = snapshots[baselineIdx];
  const metricDef = METRICS.find((m) => m.id === metric)!;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarRange className="h-4 w-4 text-primary" /> Period Comparison
        </CardTitle>
        <select
          value={baselineIdx}
          onChange={(e) => setBaselineIdx(Number(e.target.value))}
          className="rounded-md border bg-background px-2 py-1 text-xs outline-none"
        >
          {snapshots.slice(0, -1).map((s, i) => (
            <option key={s.period} value={i}>
              vs {s.period}
            </option>
          ))}
        </select>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3">
          {METRICS.map((m) => {
            const cur = current[m.id];
            const base = baseline[m.id];
            const delta = Math.round((cur - base) * 10) / 10;
            const improving = m.downGood ? delta < 0 : delta > 0;
            const Icon = delta === 0 ? Minus : delta > 0 ? ArrowUp : ArrowDown;
            return (
              <button
                key={m.id}
                onClick={() => setMetric(m.id)}
                className={cn(
                  "rounded-lg border p-2.5 text-left transition-colors",
                  metric === m.id ? "border-primary bg-accent" : "hover:bg-muted",
                )}
              >
                <div className="text-xs text-muted-foreground">{m.label}</div>
                <div className="mt-0.5 text-lg font-semibold tabular-nums">{m.fmt(cur)}</div>
                <div className={cn("flex items-center gap-0.5 text-[11px] font-medium", delta === 0 ? "text-muted-foreground" : improving ? "text-success" : "text-destructive")}>
                  <Icon className="h-3 w-3" />
                  {m.fmt(Math.abs(delta))} vs {baseline.period}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          <ResponsiveContainer width="100%" height={140}>
            <LineChart data={snapshots} margin={{ top: 6, right: 10, left: -14, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={t.grid} vertical={false} />
              <XAxis dataKey="period" tick={{ fill: t.axis, fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fill: t.axis, fontSize: 11 }} tickLine={false} axisLine={false} domain={["auto", "auto"]} />
              <Tooltip
                contentStyle={{ background: t.tooltipBg, border: `1px solid ${t.tooltipBorder}`, borderRadius: 8, fontSize: 12 }}
                formatter={(v: number) => [metricDef.fmt(v), metricDef.label]}
              />
              <Line type="monotone" dataKey={metric} stroke={t.series[0]} strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
