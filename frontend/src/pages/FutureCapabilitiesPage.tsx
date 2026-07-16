import {
  MessageSquareText,
  FileText,
  TrendingUp,
  BookOpen,
  Workflow,
  ShieldCheck,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const CAPABILITIES = [
  {
    icon: MessageSquareText,
    title: "Natural-language analytics over governed data",
    status: "Prototype available",
    detail:
      "Ask questions in plain English and get answers computed from the same governed metrics the dashboard uses — never raw tables. The AI Assistant preview already does this via server-side analytics tools, so numbers stay consistent and access stays governed.",
  },
  {
    icon: FileText,
    title: "AI-generated executive summaries",
    status: "Roadmap",
    detail:
      "Auto-draft the narrative that today is rule-based: 'Headcount up 5.5% QoQ; Commercial attrition remains the key risk.' Generated from the governed metric layer, with the underlying figures always cited.",
  },
  {
    icon: TrendingUp,
    title: "Forecasting & scenario planning",
    status: "Roadmap",
    detail:
      "Model 'what if we accelerate Clinical hiring by 20%?' against budget and attrition assumptions. Projections run on the same fact table, keeping scenarios reconcilable with actuals.",
  },
  {
    icon: BookOpen,
    title: "HR policy assistant (RAG)",
    status: "Prototype available",
    detail:
      "Grounded answers to policy questions (leave, benefits, conduct, WFH) with citations and a confidence signal. Retrieval is RBAC-filtered so restricted documents are never surfaced to the wrong role.",
  },
  {
    icon: Workflow,
    title: "Workflow automation",
    status: "Roadmap",
    detail:
      "Leave requests, approvals, and onboarding steps driven through the assistant with server-side authorization — the model proposes actions, the platform authorizes and executes them.",
  },
  {
    icon: ShieldCheck,
    title: "Guardrails, RBAC, audit & provider abstraction",
    status: "Built today",
    detail:
      "The trust foundation is already in place: pre-model guardrails, role-based access enforced server-side, full audit logging, and a provider-agnostic LLM layer. AI features light up on top of this — not around it.",
  },
];

const STATUS_VARIANT: Record<string, "success" | "default" | "secondary"> = {
  "Built today": "success",
  "Prototype available": "default",
  Roadmap: "secondary",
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
              <h2 className="text-lg font-semibold">AI is the roadmap, not the product — yet</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Helixa is an analytics platform first: a governed single source of truth for workforce data with an
                interactive dashboard that replaces legacy BI reports. The capabilities below are built on top of that
                same governed foundation, and can be switched on incrementally as the organization is ready — without
                re-plumbing data access or security.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          {CAPABILITIES.map((c) => {
            const Icon = c.icon;
            return (
              <Card key={c.title}>
                <CardHeader className="flex-row items-start gap-3 space-y-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <Icon className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base">{c.title}</CardTitle>
                    </div>
                    <Badge variant={STATUS_VARIANT[c.status]} className="mt-1.5">
                      {c.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">{c.detail}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Provider abstraction: OpenAI or Anthropic, minimal change</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Every AI capability sits behind a single provider-agnostic interface. The live preview runs on OpenAI
              (API availability), and a complete Anthropic/Claude adapter ships alongside it — production-ready and
              inactive until an Anthropic key is supplied. Switching is a one-line environment variable; no feature code
              changes.
            </p>
            <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/40 p-4 text-sm">
              <Badge variant="success">OpenAI · active</Badge>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
              <code className="rounded bg-background px-2 py-1 text-xs">LLM_PROVIDER=anthropic</code>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
              <Badge variant="outline">Anthropic / Claude · ready, inactive</Badge>
            </div>
            <p className="text-xs text-muted-foreground/70">
              The abstraction means model choice is a deployment decision, not an architectural one — governance,
              guardrails, and audit apply identically regardless of provider.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
