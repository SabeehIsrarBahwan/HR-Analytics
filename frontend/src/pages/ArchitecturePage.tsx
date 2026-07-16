import {
  Database,
  Server,
  MonitorSmartphone,
  Bot,
  ArrowDown,
  Users2,
  Briefcase,
  Building2,
  ShieldCheck,
  Info,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const SOURCES = [
  { icon: Briefcase, name: "Greenhouse", sub: "ATS / recruiting" },
  { icon: Users2, name: "ADP", sub: "Payroll & HRIS" },
  { icon: Building2, name: "Workday", sub: "Core HR / HRIS" },
];

function Layer({
  icon: Icon,
  title,
  badge,
  children,
  accent,
}: {
  icon: typeof Database;
  title: string;
  badge?: string;
  children: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <Card className={accent ? "border-primary/40 bg-accent/30" : ""}>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon className="h-4 w-4 text-primary" /> {title}
        </CardTitle>
        {badge && <Badge variant={accent ? "default" : "secondary"}>{badge}</Badge>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Arrow({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center py-1 text-muted-foreground">
      <ArrowDown className="h-5 w-5" />
      {label && <span className="text-[11px]">{label}</span>}
    </div>
  );
}

export function ArchitecturePage() {
  return (
    <div className="p-6">
      <div className="mx-auto max-w-3xl space-y-1">
        <Card className="mb-5 border-primary/20 bg-accent/40">
          <CardContent className="flex items-start gap-3 p-5">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div className="text-sm leading-relaxed text-muted-foreground">
              <span className="font-medium text-foreground">From POC to production.</span> This demo reads mock JSON
              files as a stand-in for the enterprise data platform. In production, the same API contract is served from a
              governed <span className="font-medium text-foreground">Snowflake</span> model — nothing in the frontend or
              the API surface changes.
            </div>
          </CardContent>
        </Card>

        {/* HR source systems */}
        <Layer icon={Database} title="HR Source Systems" badge="Systems of record">
          <div className="grid grid-cols-3 gap-3">
            {SOURCES.map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.name} className="rounded-lg border bg-background p-3 text-center">
                  <Icon className="mx-auto mb-1.5 h-5 w-5 text-muted-foreground" />
                  <div className="text-sm font-medium">{s.name}</div>
                  <div className="text-[11px] text-muted-foreground">{s.sub}</div>
                </div>
              );
            })}
          </div>
        </Layer>

        <Arrow label="Ingest / ELT (Fivetran, Airbyte, native connectors)" />

        {/* Snowflake */}
        <Layer icon={Database} title="Snowflake — Governed Enterprise Data Platform" badge="Single source of truth" accent>
          <p className="text-sm leading-relaxed text-muted-foreground">
            All HR systems land in Snowflake and are modeled into conformed, governed marts (the production equivalent of
            this POC's <code className="rounded bg-background px-1 text-xs">teams</code> fact table). Row/column-level
            security, masking policies, and role grants live here — one governed definition of every metric, eliminating
            the spreadsheet-and-silo sprawl that legacy BI accumulates.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="secondary">Conformed marts</Badge>
            <Badge variant="secondary">Row/column security</Badge>
            <Badge variant="secondary">Masking policies</Badge>
            <Badge variant="secondary">Single metric definitions</Badge>
          </div>
        </Layer>

        <Arrow label="Governed queries (parameterized, least-privilege)" />

        {/* FastAPI */}
        <Layer icon={Server} title="FastAPI — Governed API Layer" badge="This POC's backend">
          <p className="text-sm leading-relaxed text-muted-foreground">
            FastAPI exposes governed, role-aware endpoints — the same ones this demo serves today. Governance (RBAC,
            data scope, sensitive-metric gating) and audit logging live here, so every consumer inherits consistent
            security regardless of how they query.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="secondary">RBAC & data scope</Badge>
            <Badge variant="secondary">Report-access audit</Badge>
            <Badge variant="secondary">Provider-agnostic AI</Badge>
          </div>
        </Layer>

        {/* Consumers: React + AI */}
        <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
          <div className="flex flex-col items-center">
            <div className="mb-1 flex text-muted-foreground"><ArrowDown className="h-5 w-5" /></div>
            <Layer icon={MonitorSmartphone} title="React Frontend" badge="Live">
              <p className="text-sm leading-relaxed text-muted-foreground">
                The Workforce Intelligence dashboards — interactive drill-down, cross-filter, and explainable metrics
                that replace static Power BI reports.
              </p>
            </Layer>
          </div>
          <div className="flex flex-col items-center">
            <div className="mb-1 flex text-muted-foreground"><ArrowDown className="h-5 w-5" /></div>
            <Layer icon={Bot} title="Future AI Services" badge="Roadmap">
              <p className="text-sm leading-relaxed text-muted-foreground">
                NL analytics, summaries, and forecasting query the <span className="font-medium text-foreground">same
                governed APIs</span> — never the raw database. AI inherits the platform's security and consistency
                instead of creating a new data silo.
              </p>
            </Layer>
          </div>
        </div>

        <Card className="mt-5">
          <CardHeader className="flex-row items-center gap-2 space-y-0">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <CardTitle className="text-base">Why this ordering matters</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Because AI services consume the governed API rather than raw tables, there is exactly one place that
              defines what each role can see and how each metric is computed. Analytics and AI can never disagree on a
              number, and turning on an AI feature never widens data access — the governance boundary is upstream of
              every consumer.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
