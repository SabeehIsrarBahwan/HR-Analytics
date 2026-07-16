import { Lightbulb, AlertTriangle, AlertCircle, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Recommendation } from "@/types";

const SEVERITY: Record<string, { icon: typeof AlertTriangle; variant: "destructive" | "warning" | "secondary"; label: string }> = {
  high: { icon: AlertTriangle, variant: "destructive", label: "High" },
  medium: { icon: AlertCircle, variant: "warning", label: "Medium" },
  low: { icon: CheckCircle2, variant: "secondary", label: "Low" },
};

export function RecommendationsPanel({ recommendations }: { recommendations: Recommendation[] }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Lightbulb className="h-4 w-4 text-primary" /> Recommendations
        </CardTitle>
        <Badge variant="outline">Rule-based</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        {recommendations.map((r, i) => {
          const s = SEVERITY[r.severity] ?? SEVERITY.low;
          const Icon = s.icon;
          return (
            <div key={i} className="flex gap-3 rounded-lg border bg-background/60 p-3">
              <Icon
                className={
                  "h-4 w-4 mt-0.5 shrink-0 " +
                  (r.severity === "high" ? "text-destructive" : r.severity === "medium" ? "text-warning" : "text-success")
                }
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{r.title}</span>
                  <Badge variant={s.variant} className="shrink-0">{s.label}</Badge>
                </div>
                <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{r.detail}</p>
              </div>
            </div>
          );
        })}
        <p className="pt-1 text-[11px] text-muted-foreground/70">
          Derived deterministically from the underlying metrics — not AI-generated. AI-authored narratives are on the roadmap (see Future Capabilities).
        </p>
      </CardContent>
    </Card>
  );
}
