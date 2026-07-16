import { Sparkles, AlertTriangle, TrendingDown, TrendingUp, Target } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardSummary } from "@/types";

/**
 * Derives a few headline insights directly from the workforce data. These are
 * deterministic (computed client-side from the same figures the charts show),
 * not a live LLM call — the Copilot page is where free-form AI Q&A lives. This
 * keeps the dashboard fast and its "insights" verifiable against the charts.
 */
function buildInsights(s: DashboardSummary) {
  const out: { icon: typeof Target; tone: string; text: string }[] = [];

  const topGap = s.staffing_gaps.by_country[0];
  if (topGap) {
    out.push({
      icon: Target,
      tone: "text-warning",
      text: `${topGap.country} is furthest below approved staffing — ${topGap.gap} roles short (${topGap.current}/${topGap.approved}).`,
    });
  }

  const hc = s.kpis;
  out.push({
    icon: TrendingUp,
    tone: "text-primary",
    text: `Current headcount is ${hc.current_headcount.toLocaleString()}, ${(
      hc.board_approved_headcount - hc.current_headcount
    ).toLocaleString()} below the board-approved ceiling of ${hc.board_approved_headcount.toLocaleString()}.`,
  });

  if (s.attrition) {
    const top = [...s.attrition.by_business_unit].sort((a, b) => b.regrettable - a.regrettable)[0];
    out.push({
      icon: AlertTriangle,
      tone: "text-destructive",
      text: `Highest regrettable attrition is in ${top.business_unit} (${top.regrettable} regrettable exits YTD).`,
    });
  }

  if (s.budget) {
    out.push({
      icon: TrendingDown,
      tone: "text-muted-foreground",
      text: `Budget utilization at ${s.budget.budget_utilization_pct}% of the $${(
        s.budget.total_budget / 1_000_000
      ).toFixed(1)}M total workforce budget.`,
    });
  }

  return out;
}

export function InsightsPanel({ summary }: { summary: DashboardSummary }) {
  const insights = buildInsights(summary);
  return (
    <Card className="bg-accent/40 border-primary/20">
      <CardHeader className="flex-row items-center gap-2 space-y-0">
        <Sparkles className="h-4 w-4 text-primary" />
        <CardTitle className="text-base">AI Insights</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {insights.map((ins, i) => {
          const Icon = ins.icon;
          return (
            <div key={i} className="flex gap-3 text-sm">
              <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${ins.tone}`} />
              <span className="leading-snug">{ins.text}</span>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
