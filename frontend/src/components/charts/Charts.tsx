import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ComposedChart,
} from "recharts";
import { useChartTheme } from "./chartTheme";

const AXIS_FONT = 12;

function useTooltipStyle() {
  const t = useChartTheme();
  return {
    contentStyle: {
      background: t.tooltipBg,
      border: `1px solid ${t.tooltipBorder}`,
      borderRadius: 8,
      fontSize: 12,
      color: "inherit",
    },
    labelStyle: { color: t.axis, fontWeight: 600 },
  };
}

export function HeadcountTrendChart({ data }: { data: { month: string; headcount: number }[] }) {
  const t = useChartTheme();
  const tt = useTooltipStyle();
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id="hcFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={t.series[0]} stopOpacity={0.35} />
            <stop offset="100%" stopColor={t.series[0]} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke={t.grid} vertical={false} />
        <XAxis dataKey="month" tick={{ fill: t.axis, fontSize: AXIS_FONT }} tickLine={false} axisLine={false} />
        <YAxis domain={["dataMin - 20", "dataMax + 20"]} tick={{ fill: t.axis, fontSize: AXIS_FONT }} tickLine={false} axisLine={false} />
        <Tooltip {...tt} />
        <Area type="monotone" dataKey="headcount" stroke={t.series[0]} strokeWidth={2} fill="url(#hcFill)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

interface BarDatum {
  label: string;
  value: number;
  compare?: number;
}

export function ComparisonBarChart({
  data,
  valueName = "Current",
  compareName = "Approved",
}: {
  data: BarDatum[];
  valueName?: string;
  compareName?: string;
}) {
  const t = useChartTheme();
  const tt = useTooltipStyle();
  const hasCompare = data.some((d) => d.compare !== undefined);
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }} barGap={2}>
        <CartesianGrid strokeDasharray="3 3" stroke={t.grid} vertical={false} />
        <XAxis dataKey="label" tick={{ fill: t.axis, fontSize: 11 }} tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={60} />
        <YAxis tick={{ fill: t.axis, fontSize: AXIS_FONT }} tickLine={false} axisLine={false} />
        <Tooltip {...tt} cursor={{ fill: t.grid, opacity: 0.3 }} />
        {hasCompare && <Legend wrapperStyle={{ fontSize: 12 }} />}
        <Bar dataKey="value" name={valueName} fill={t.series[0]} radius={[4, 4, 0, 0]} />
        {hasCompare && <Bar dataKey="compare" name={compareName} fill={t.series[1]} radius={[4, 4, 0, 0]} />}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function HiringFunnelChart({ data }: { data: { stage: string; candidates: number }[] }) {
  const t = useChartTheme();
  const tt = useTooltipStyle();
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart layout="vertical" data={data} margin={{ top: 4, right: 16, left: 24, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={t.grid} horizontal={false} />
        <XAxis type="number" tick={{ fill: t.axis, fontSize: AXIS_FONT }} tickLine={false} axisLine={false} />
        <YAxis type="category" dataKey="stage" tick={{ fill: t.axis, fontSize: AXIS_FONT }} tickLine={false} axisLine={false} width={110} />
        <Tooltip {...tt} cursor={{ fill: t.grid, opacity: 0.3 }} />
        <Bar dataKey="candidates" radius={[0, 4, 4, 0]}>
          {data.map((_, i) => (
            <Cell key={i} fill={t.series[i % t.series.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({ data }: { data: { label: string; value: number }[] }) {
  const t = useChartTheme();
  const tt = useTooltipStyle();
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="label" innerRadius={60} outerRadius={95} paddingAngle={2}>
          {data.map((_, i) => (
            <Cell key={i} fill={t.series[i % t.series.length]} />
          ))}
        </Pie>
        <Tooltip {...tt} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

function AttritionTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const regr = payload.find((p: any) => p.dataKey === "regrettable")?.value ?? 0;
  const nonReg = payload.find((p: any) => p.dataKey === "non_regrettable")?.value ?? 0;
  const total = regr + nonReg;
  const interp =
    total === 0
      ? "No exits recorded."
      : regr >= nonReg
        ? "Mostly regrettable — attention warranted; this is talent you meant to keep."
        : "Mostly non-regrettable — healthier churn (performance/restructuring).";
  return (
    <div className="max-w-[220px] rounded-lg border bg-card px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-semibold">{label}</div>
      <div className="space-y-0.5 text-muted-foreground">
        <div>Regrettable: <span className="font-medium text-foreground">{regr}</span></div>
        <div>Non-regrettable: <span className="font-medium text-foreground">{nonReg}</span></div>
      </div>
      <div className="mt-1.5 border-t pt-1.5 text-[11px] leading-snug text-muted-foreground">{interp}</div>
    </div>
  );
}

export function AttritionChart({
  data,
  onSelect,
}: {
  data: { business_unit: string; regrettable: number; non_regrettable: number }[];
  onSelect?: (label: string) => void;
}) {
  const t = useChartTheme();
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={t.grid} vertical={false} />
        <XAxis dataKey="business_unit" tick={{ fill: t.axis, fontSize: 10 }} tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={70} />
        <YAxis tick={{ fill: t.axis, fontSize: AXIS_FONT }} tickLine={false} axisLine={false} />
        <Tooltip content={<AttritionTooltip />} cursor={{ fill: t.grid, opacity: 0.3 }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="regrettable" name="Regrettable" stackId="a" fill={t.series[4]} cursor={onSelect ? "pointer" : undefined} onClick={(d: any) => onSelect?.(d.business_unit)} />
        <Bar dataKey="non_regrettable" name="Non-regrettable" stackId="a" fill={t.series[1]} radius={[4, 4, 0, 0]} cursor={onSelect ? "pointer" : undefined} onClick={(d: any) => onSelect?.(d.business_unit)} />
      </BarChart>
    </ResponsiveContainer>
  );
}

interface DistDatum {
  label: string;
  current: number;
  approved?: number;
  gap?: number;
  attrition_pct?: number;
  open_roles?: number;
}

function DistributionTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const d: DistDatum = payload[0].payload;
  return (
    <div className="rounded-lg border bg-card px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-semibold">{d.label}</div>
      <div className="space-y-0.5 text-muted-foreground">
        <div>Current: <span className="font-medium text-foreground">{d.current.toLocaleString()}</span></div>
        {d.approved !== undefined && (
          <div>Approved: <span className="font-medium text-foreground">{d.approved.toLocaleString()}</span></div>
        )}
        {d.gap !== undefined && d.gap > 0 && (
          <div>Gap: <span className="font-medium text-warning">-{d.gap}</span></div>
        )}
        {d.attrition_pct !== undefined && (
          <div>Attrition: <span className="font-medium text-foreground">{d.attrition_pct}%</span></div>
        )}
        {d.open_roles !== undefined && (
          <div>Open roles: <span className="font-medium text-foreground">{d.open_roles}</span></div>
        )}
      </div>
      {d.approved !== undefined && (
        <div className="mt-1.5 border-t pt-1.5 text-[11px] leading-snug text-muted-foreground">
          {d.gap && d.gap > 0
            ? `${Math.round((d.current / d.approved) * 100)}% of approved filled — understaffed by ${d.gap}.`
            : "At or above approved headcount."}
        </div>
      )}
      <div className="mt-1 text-[10px] text-muted-foreground/70">Click to drill down / cross-filter</div>
    </div>
  );
}

/** Clickable current-vs-approved distribution — the primary drill-down chart. */
export function DistributionChart({
  data,
  onSelect,
  showApproved = true,
}: {
  data: DistDatum[];
  onSelect?: (label: string) => void;
  showApproved?: boolean;
}) {
  const t = useChartTheme();
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }} barGap={2}>
        <CartesianGrid strokeDasharray="3 3" stroke={t.grid} vertical={false} />
        <XAxis dataKey="label" tick={{ fill: t.axis, fontSize: 11 }} tickLine={false} axisLine={false} interval={0} angle={-20} textAnchor="end" height={70} />
        <YAxis tick={{ fill: t.axis, fontSize: AXIS_FONT }} tickLine={false} axisLine={false} />
        <Tooltip content={<DistributionTooltip />} cursor={{ fill: t.grid, opacity: 0.3 }} />
        {showApproved && <Legend wrapperStyle={{ fontSize: 12 }} />}
        <Bar
          dataKey="current"
          name="Current"
          fill={t.series[0]}
          radius={[4, 4, 0, 0]}
          cursor={onSelect ? "pointer" : undefined}
          onClick={(d: any) => onSelect?.(d.label)}
        />
        {showApproved && <Bar dataKey="approved" name="Approved" fill={t.series[1]} radius={[4, 4, 0, 0]} />}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ForecastChart({
  data,
}: {
  data: { quarter: string; planned_hires: number; projected_headcount: number }[];
}) {
  const t = useChartTheme();
  const tt = useTooltipStyle();
  return (
    <ResponsiveContainer width="100%" height={280}>
      <ComposedChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={t.grid} vertical={false} />
        <XAxis dataKey="quarter" tick={{ fill: t.axis, fontSize: AXIS_FONT }} tickLine={false} axisLine={false} />
        <YAxis yAxisId="left" tick={{ fill: t.axis, fontSize: AXIS_FONT }} tickLine={false} axisLine={false} />
        <YAxis yAxisId="right" orientation="right" tick={{ fill: t.axis, fontSize: AXIS_FONT }} tickLine={false} axisLine={false} />
        <Tooltip {...tt} cursor={{ fill: t.grid, opacity: 0.3 }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar yAxisId="left" dataKey="planned_hires" name="Planned hires" fill={t.series[0]} radius={[4, 4, 0, 0]} />
        <Line yAxisId="right" type="monotone" dataKey="projected_headcount" name="Projected headcount" stroke={t.series[2]} strokeWidth={2} dot={{ r: 3 }} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
