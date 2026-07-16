import { Cpu, ShieldCheck, Palette, Database, GitBranch } from "lucide-react";
import { useSession } from "@/hooks/useSession";
import { useTheme } from "@/hooks/useTheme";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function SettingsPage() {
  const { current, provider } = useSession();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="p-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <SettingRow
          icon={Cpu}
          title="LLM Provider"
          description="The active chat provider. Swapping to Anthropic/Claude is a one-line env var change (LLM_PROVIDER=anthropic); the adapter is code-complete but inactive without an Anthropic API key."
        >
          <div className="flex items-center gap-2">
            <Badge variant="success">{provider}</Badge>
            <Badge variant="outline">anthropic (ready, inactive)</Badge>
          </div>
        </SettingRow>

        <SettingRow
          icon={ShieldCheck}
          title="Session & Role"
          description="Simulated authenticated identity. In production this comes from SSO/JWT, never a client field. RBAC (retrieval filtering, tool authorization, dashboard gating) is enforced server-side against this role."
        >
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{current?.name}</Badge>
            <Badge variant={current?.role === "hr_admin" ? "default" : "outline"}>
              {current?.role}
            </Badge>
          </div>
        </SettingRow>

        <SettingRow icon={Palette} title="Appearance" description="Theme preference is stored locally.">
          <Button variant="outline" size="sm" onClick={toggleTheme}>
            Switch to {theme === "dark" ? "light" : "dark"} mode
          </Button>
        </SettingRow>

        <SettingRow
          icon={Database}
          title="Data Sources"
          description="This POC uses mock enterprise data — a JSON HRMS for leave, a JSON workforce dataset for analytics, and Markdown policy docs embedded into a local Chroma vector store."
        >
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">Chroma (RAG)</Badge>
            <Badge variant="secondary">workforce.json</Badge>
            <Badge variant="secondary">employees.json</Badge>
            <Badge variant="secondary">SQLite (audit)</Badge>
          </div>
        </SettingRow>

        <SettingRow
          icon={GitBranch}
          title="Guardrails & Audit"
          description="A pre-LLM regex guardrail routes sensitive categories (harassment, third-party salary, legal, immigration, self-harm) straight to escalation. Every interaction — including escalations — is written to the audit trail."
        >
          <Badge variant="success">Active</Badge>
        </SettingRow>
      </div>
    </div>
  );
}

function SettingRow({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof Cpu;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-start gap-3 space-y-0">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="flex-1">
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription className="mt-1">{description}</CardDescription>
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
