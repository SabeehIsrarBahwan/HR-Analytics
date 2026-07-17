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
  Ban,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const SOURCES = [
  { icon: Briefcase, name: "Greenhouse", sub: "ATS / recruiting" },
  { icon: Users2, name: "ADP", sub: "Payroll & HRIS" },
  { icon: Building2, name: "Workday", sub: "Core HR / HRIS" },
];

function LayerCard({
  step,
  icon: Icon,
  title,
  badge,
  accent,
  children,
}: {
  step: number;
  icon: typeof Database;
  title: string;
  badge?: string;
  accent?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Card className={accent ? "border-primary/40 bg-accent/30" : ""}>
      <CardContent className="p-5">
        <div className="mb-2 flex items-center gap-3">
          <div
            className={
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold " +
              (accent ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")
            }
          >
            {step}
          </div>
          <Icon className="h-4 w-4 text-primary" />
          <h3 className="flex-1 font-semibold">{title}</h3>
          {badge && <Badge variant={accent ? "default" : "secondary"}>{badge}</Badge>}
        </div>
        <div className="pl-11">{children}</div>
      </CardContent>
    </Card>
  );
}

function Connector({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center py-1 text-muted-foreground">
      <ArrowDown className="h-5 w-5" />
      <span className="text-[11px]">{label}</span>
    </div>
  );
}

export function ArchitecturePage() {
  return (
    <div className="p-6">
      <div className="mx-auto max-w-3xl">
        <Card className="mb-5 border-primary/20 bg-accent/40">
          <CardContent className="flex items-start gap-3 p-5">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div className="text-sm leading-relaxed text-muted-foreground">
              <span className="font-medium text-foreground">From proof-of-concept to production.</span> This demo reads
              mock JSON as a stand-in for the enterprise data platform. In production the same API contract is served
              from a governed <span className="font-medium text-foreground">Snowflake</span> model — the React
              application and the API surface don't change. Five layers, one governed source of truth.
            </div>
          </CardContent>
        </Card>

        <div className="space-y-1">
          {/* 1. Source systems */}
          <LayerCard step={1} icon={Database} title="Source Systems" badge="Systems of record">
            <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
              The HR systems where data is actually created — recruiting, payroll, and core HR. They are systems of
              record, not analytics tools, and each holds only its slice of the picture.
            </p>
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
          </LayerCard>

          <Connector label="Ingest / ELT — Fivetran, Airbyte, native connectors" />

          {/* 2. Snowflake */}
          <LayerCard step={2} icon={Database} title="Snowflake — Governed Data Platform" badge="Single source of truth" accent>
            <p className="text-sm leading-relaxed text-muted-foreground">
              All source systems land in Snowflake and are modeled into conformed, governed marts — the production
              equivalent of this PoC's single <code className="rounded bg-background px-1 text-xs">teams</code> fact
              table. This is where the enterprise agrees on <span className="font-medium text-foreground">one
              definition of every metric</span> and where data security lives.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {[
                ["Conformed marts + semantic model", "One agreed definition of headcount, attrition, vacancy…"],
                ["Row & column-level security", "Who can see which rows/columns, set once, centrally"],
                ["Masking policies", "Sensitive fields masked by role at the data layer"],
                ["Governed by design", "Eliminates the spreadsheet-and-silo sprawl of legacy BI"],
              ].map(([t, d]) => (
                <div key={t} className="rounded-lg border bg-background/70 p-2.5">
                  <div className="text-xs font-medium">{t}</div>
                  <div className="text-[11px] text-muted-foreground">{d}</div>
                </div>
              ))}
            </div>
          </LayerCard>

          <Connector label="Governed queries — parameterized, least-privilege" />

          {/* 3. Governed APIs */}
          <LayerCard step={3} icon={Server} title="Governed API Layer (FastAPI)" badge="This PoC's backend">
            <p className="text-sm leading-relaxed text-muted-foreground">
              FastAPI exposes governed, role-aware endpoints — the same ones this demo serves today. This is the
              <span className="font-medium text-foreground"> one gate</span> every consumer goes through: RBAC, data
              scope, sensitive-metric gating, and audit logging all live here, so no consumer can bypass them.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge variant="secondary">RBAC & data scope</Badge>
              <Badge variant="secondary">Sensitive-metric gating</Badge>
              <Badge variant="secondary">Report-access audit</Badge>
              <Badge variant="secondary">Provider-agnostic AI hook</Badge>
            </div>
          </LayerCard>

          <Connector label="Governed APIs — consumed identically by every client" />

          {/* 4 + 5: consumers */}
          <div className="grid gap-3 sm:grid-cols-2">
            <LayerCard step={4} icon={MonitorSmartphone} title="React Application" badge="Live today">
              <p className="text-sm leading-relaxed text-muted-foreground">
                The Workforce Intelligence dashboards — interactive drill-down, cross-filter, and explainable metrics
                that replace static BI reports.
              </p>
            </LayerCard>

            <LayerCard step={5} icon={Bot} title="Future AI Layer" badge="Roadmap">
              <p className="text-sm leading-relaxed text-muted-foreground">
                NL analytics (Cortex Analyst), document search (Cortex Search), summaries and forecasting — added later,
                calling the <span className="font-medium text-foreground">same governed APIs</span>.
              </p>
            </LayerCard>
          </div>
        </div>

        {/* The key callout */}
        <Card className="mt-5 border-primary/30 bg-primary/5">
          <CardContent className="flex items-start gap-3 p-5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div className="text-sm leading-relaxed">
              <div className="font-semibold">AI plugs into the governed layer — never into source systems.</div>
              <p className="mt-1 text-muted-foreground">
                Future AI services query the governed API / Snowflake semantic model, not raw HR databases. That means
                there is exactly one place defining what each role can see and how each metric is computed — analytics
                and AI can never disagree on a number, and switching on an AI feature never widens data access.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="destructive" className="gap-1">
                  <Ban className="h-3 w-3" /> AI → raw source systems
                </Badge>
                <span className="text-muted-foreground">avoided</span>
                <Badge variant="success" className="gap-1">
                  <ShieldCheck className="h-3 w-3" /> AI → governed APIs
                </Badge>
                <span className="text-muted-foreground">the only path</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="mt-3">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Info className="h-4 w-4 text-primary" /> Claude runs inside Snowflake
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Anthropic's Claude models are available natively in Snowflake Cortex, so AI can run <span className="font-medium text-foreground">inside the Snowflake security perimeter</span> — the governed data never leaves
              to reach an external model. Because our backend already isolates the model behind a provider-agnostic
              interface, adopting Claude-in-Cortex is a configuration change, not a re-architecture.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
