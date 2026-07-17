import {
  CheckCircle2,
  Circle,
  BarChart3,
  MousePointerClick,
  ShieldCheck,
  ScrollText,
  MessageSquareText,
  Database,
  Search,
  FileText,
  TrendingUp,
  GitBranch,
  Workflow,
  CalendarCheck,
  CheckSquare,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Status = "shipped" | "preview" | "planned";

interface Capability {
  icon: typeof BarChart3;
  title: string;
  detail: string;
  status?: Status;
}

interface Phase {
  no: number;
  title: string;
  timeframe: string;
  theme: string;
  state: "done" | "next" | "later";
  capabilities: Capability[];
}

const PHASES: Phase[] = [
  {
    no: 1,
    title: "Governed Analytics Platform",
    timeframe: "Available today",
    theme: "Replace legacy BI with a governed, interactive React platform.",
    state: "done",
    capabilities: [
      { icon: BarChart3, title: "Workforce Analytics", detail: "Headcount, attrition, vacancy, budget and pipeline over one governed fact table.", status: "shipped" },
      { icon: MousePointerClick, title: "Interactive Dashboards", detail: "Drill-down, cross-filter, explain-this-metric, and period comparison — beyond static BI.", status: "shipped" },
      { icon: ShieldCheck, title: "Governance & RBAC", detail: "Role-specific dashboards and data scope enforced server-side, not in the UI.", status: "shipped" },
      { icon: ScrollText, title: "Audit", detail: "Report-access trail: who viewed which report, at what scope and with which filters.", status: "shipped" },
    ],
  },
  {
    no: 2,
    title: "Natural-Language & Assisted Analytics",
    timeframe: "Once Snowflake is the governed foundation",
    theme: "Add AI on top of the governed layer — inheriting the same RBAC and audit.",
    state: "next",
    capabilities: [
      { icon: MessageSquareText, title: "Natural Language Analytics", detail: "Ask questions in plain English; answers computed from governed metrics, never raw tables.", status: "preview" },
      { icon: Database, title: "Cortex Analyst", detail: "Snowflake's managed NL→SQL over a semantic model — the production engine for NL analytics.", status: "planned" },
      { icon: Search, title: "Cortex Search", detail: "Managed retrieval for policy/document search (the production form of our RAG preview).", status: "preview" },
      { icon: FileText, title: "Executive Summaries", detail: "Auto-drafted narratives of the metrics, always citing the underlying governed figures.", status: "planned" },
    ],
  },
  {
    no: 3,
    title: "Predictive & Agentic Workflows",
    timeframe: "As the platform matures",
    theme: "Move from describing the workforce to planning and acting on it.",
    state: "later",
    capabilities: [
      { icon: TrendingUp, title: "Forecasting", detail: "Project headcount, attrition and cost forward on the same governed data.", status: "planned" },
      { icon: GitBranch, title: "Scenario Planning", detail: "Model 'what if we accelerate hiring 20%?' against budget and attrition assumptions.", status: "planned" },
      { icon: Workflow, title: "Agentic HR Workflows", detail: "The assistant proposes actions; the platform authorizes and executes them server-side.", status: "planned" },
      { icon: CalendarCheck, title: "Leave Automation", detail: "Leave requests handled conversationally with server-side authorization.", status: "planned" },
      { icon: CheckSquare, title: "Approvals", detail: "Routed approvals with full audit — governance carried through every step.", status: "planned" },
    ],
  },
];

const STATUS_META: Record<Status, { label: string; variant: "success" | "default" | "secondary" }> = {
  shipped: { label: "Shipped", variant: "success" },
  preview: { label: "Preview", variant: "default" },
  planned: { label: "Planned", variant: "secondary" },
};

const STATE_META: Record<Phase["state"], { label: string; icon: typeof CheckCircle2; tone: string }> = {
  done: { label: "Delivered", icon: CheckCircle2, tone: "text-success" },
  next: { label: "Next", icon: Circle, tone: "text-primary" },
  later: { label: "Later", icon: Circle, tone: "text-muted-foreground" },
};

export function FutureCapabilitiesPage() {
  return (
    <div className="p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <Card className="border-primary/20 bg-accent/40">
          <CardContent className="flex items-start gap-4 p-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">A phased roadmap on a governed foundation</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                The platform delivers value as a governed analytics product today. AI is introduced incrementally in
                later phases — each capability plugs into the same governed data, RBAC, and audit already in place, so
                the organization can turn on AI when it's ready without re-plumbing security.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          {PHASES.map((phase) => {
            const StateIcon = STATE_META[phase.state].icon;
            return (
              <div key={phase.no}>
                <div className="mb-3 flex flex-wrap items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {phase.no}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold">Phase {phase.no} — {phase.title}</h3>
                      <span className={"inline-flex items-center gap-1 text-xs font-medium " + STATE_META[phase.state].tone}>
                        <StateIcon className="h-3.5 w-3.5" />
                        {STATE_META[phase.state].label}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground">{phase.timeframe} · {phase.theme}</div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {phase.capabilities.map((c) => {
                    const Icon = c.icon;
                    const st = c.status ? STATUS_META[c.status] : null;
                    return (
                      <Card key={c.title} className={phase.state === "done" ? "" : "border-dashed"}>
                        <CardContent className="flex items-start gap-3 p-4">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                            <Icon className="h-4 w-4 text-primary" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-medium">{c.title}</span>
                              {st && <Badge variant={st.variant}>{st.label}</Badge>}
                            </div>
                            <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{c.detail}</p>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <Card>
          <CardContent className="space-y-4 p-5">
            <div className="text-sm font-semibold">Model-provider flexibility (OpenAI or Anthropic)</div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Every AI capability sits behind one provider-agnostic interface. The preview runs on OpenAI; a complete
              Anthropic/Claude adapter ships alongside it, production-ready and inactive until a key is supplied.
              Switching is a one-line environment variable — governance, guardrails, and audit apply identically either
              way. Claude is also available natively inside Snowflake Cortex, keeping data within the Snowflake
              perimeter.
            </p>
            <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/40 p-4 text-sm">
              <Badge variant="success">OpenAI · active in preview</Badge>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
              <code className="rounded bg-background px-2 py-1 text-xs">LLM_PROVIDER=anthropic</code>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
              <Badge variant="outline">Anthropic / Claude · ready</Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
