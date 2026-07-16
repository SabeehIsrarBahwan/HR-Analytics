import { HeartPulse, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { WorkforceHealth } from "@/types";

const BAND_TONE: Record<string, string> = {
  Excellent: "text-success",
  Good: "text-success",
  Fair: "text-warning",
  "At Risk": "text-destructive",
};

const BAND_STROKE: Record<string, string> = {
  Excellent: "hsl(var(--success))",
  Good: "hsl(var(--success))",
  Fair: "hsl(var(--warning))",
  "At Risk": "hsl(var(--destructive))",
};

export function HealthGauge({ health, onExplain }: { health: WorkforceHealth; onExplain: () => void }) {
  const { score, band, components } = health;
  // Semicircular gauge geometry.
  const radius = 70;
  const circ = Math.PI * radius; // half circle
  const dash = (score / 100) * circ;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <HeartPulse className="h-4 w-4 text-primary" /> Workforce Health
        </CardTitle>
        <button onClick={onExplain} className="text-muted-foreground hover:text-foreground" aria-label="Explain">
          <Info className="h-4 w-4" />
        </button>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center">
          <svg width="180" height="104" viewBox="0 0 180 104">
            <path d="M 20 100 A 70 70 0 0 1 160 100" fill="none" stroke="hsl(var(--muted))" strokeWidth="14" strokeLinecap="round" />
            <path
              d="M 20 100 A 70 70 0 0 1 160 100"
              fill="none"
              stroke={BAND_STROKE[band]}
              strokeWidth="14"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${circ}`}
              className="transition-all duration-700"
            />
            <text x="90" y="82" textAnchor="middle" className="fill-foreground" fontSize="30" fontWeight="700">
              {score}
            </text>
            <text x="90" y="98" textAnchor="middle" className="fill-muted-foreground" fontSize="11">
              / 100
            </text>
          </svg>
          <div className={cn("text-sm font-semibold", BAND_TONE[band])}>{band}</div>
        </div>

        <div className="mt-4 space-y-2.5">
          {components.map((c) => (
            <div key={c.key}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-muted-foreground">{c.label}</span>
                <span className="tabular-nums">{c.score} <span className="text-muted-foreground/60">×{c.weight}</span></span>
              </div>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full bg-primary/70" style={{ width: `${c.score}%` }} />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
