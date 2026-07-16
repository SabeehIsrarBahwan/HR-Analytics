import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Lock, ShieldAlert, Wrench, FileText, Eye, Filter } from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import { cn } from "@/lib/utils";
import type { AuditRow, ReportAccessRow } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Tab = "reports" | "interactions";

const PRIVILEGED = new Set(["executive", "hr", "hr_admin"]);

export function GovernancePage() {
  const { current } = useSession();
  const [tab, setTab] = useState<Tab>("reports");

  const canReports = current ? PRIVILEGED.has(current.role) : false;
  const canInteractions = current?.role === "hr_admin";

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-1 border-b">
        <TabButton active={tab === "reports"} onClick={() => setTab("reports")}>
          Report Access
        </TabButton>
        <TabButton active={tab === "interactions"} onClick={() => setTab("interactions")}>
          AI Interactions
        </TabButton>
      </div>

      {tab === "reports" &&
        (canReports ? <ReportAccessTable /> : <LockedNote text="Report-access governance is available to Executive and HR roles." />)}
      {tab === "interactions" &&
        (canInteractions ? <InteractionTable /> : <LockedNote text="The AI interaction audit is restricted to the HR Admin role." />)}
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
        active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function LockedNote({ text }: { text: string }) {
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center py-16 text-center">
        <Lock className="mb-3 h-8 w-8 text-muted-foreground" />
        <p className="max-w-md text-sm text-muted-foreground">{text}</p>
        <p className="mt-1 text-xs text-muted-foreground/70">Switch persona (top-right) to a permitted role.</p>
      </CardContent>
    </Card>
  );
}

function ReportAccessTable() {
  const { current } = useSession();
  const [rows, setRows] = useState<ReportAccessRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!current) return;
    setRows(null);
    setError(null);
    api.reportAccess(current.employee_id, current.role).then(setRows).catch((e) => setError(e.message));
  }, [current]);

  useEffect(() => load(), [load]);

  return (
    <>
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {error ? error : rows ? `${rows.length} report access event(s) — who viewed which report, at what scope and filters` : "Loading…"}
        </p>
        <Button variant="outline" size="sm" onClick={load}>
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </div>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2.5 font-medium">Time</th>
                <th className="px-3 py-2.5 font-medium">User</th>
                <th className="px-3 py-2.5 font-medium">Report</th>
                <th className="px-3 py-2.5 font-medium">Scope</th>
                <th className="px-3 py-2.5 font-medium">Filters</th>
                <th className="px-3 py-2.5 font-medium">Sensitive</th>
              </tr>
            </thead>
            <tbody>
              {rows?.map((r) => (
                <tr key={r.id} className="border-b last:border-0 align-top">
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">{r.timestamp}</td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <div className="font-medium">{r.employee_id}</div>
                    <div className="text-xs text-muted-foreground">{r.role}</div>
                  </td>
                  <td className="px-3 py-3">
                    <span className="inline-flex items-center gap-1.5">
                      <Eye className="h-3.5 w-3.5 text-muted-foreground" /> {r.report}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-muted-foreground">{r.scope ?? "Organization"}</td>
                  <td className="px-3 py-3">
                    {Object.keys(r.filters).length === 0 ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <span className="inline-flex flex-wrap items-center gap-1">
                        <Filter className="h-3 w-3 text-muted-foreground" />
                        {Object.entries(r.filters).map(([k, v]) => (
                          <Badge key={k} variant="secondary">{k}: {v}</Badge>
                        ))}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    {r.sensitive ? <Badge variant="warning">sensitive</Badge> : <Badge variant="secondary">standard</Badge>}
                  </td>
                </tr>
              ))}
              {rows && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-10 text-center text-sm text-muted-foreground">
                    No report access recorded yet. Browse the dashboard to populate the trail.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

function InteractionTable() {
  const { current } = useSession();
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!current) return;
    setRows(null);
    setError(null);
    api.auditLog(current.employee_id, current.role).then(setRows).catch((e) => setError(e.message));
  }, [current]);

  useEffect(() => load(), [load]);

  return (
    <>
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {error ? error : rows ? `${rows.length} AI interaction(s) logged` : "Loading…"}
        </p>
        <Button variant="outline" size="sm" onClick={load}>
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </div>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2.5 font-medium">Time</th>
                <th className="px-3 py-2.5 font-medium">User</th>
                <th className="px-3 py-2.5 font-medium">Question</th>
                <th className="px-3 py-2.5 font-medium">Answer</th>
                <th className="px-3 py-2.5 font-medium">Signals</th>
                <th className="px-3 py-2.5 font-medium">Provider</th>
              </tr>
            </thead>
            <tbody>
              {rows?.map((r) => (
                <tr key={r.id} className="border-b last:border-0 align-top">
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">{r.timestamp}</td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <div className="font-medium">{r.employee_id}</div>
                    <div className="text-xs text-muted-foreground">{r.role}</div>
                  </td>
                  <td className="max-w-[220px] px-3 py-3">{r.question}</td>
                  <td className="max-w-[300px] px-3 py-3 text-muted-foreground">{r.answer}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1">
                      {r.escalated && (
                        <Badge variant="destructive">
                          <ShieldAlert className="h-3 w-3" /> {r.guardrail_category ?? "escalated"}
                        </Badge>
                      )}
                      {r.sources.map((s) => (
                        <Badge key={s} variant="secondary">
                          <FileText className="h-3 w-3" /> {s}
                        </Badge>
                      ))}
                      {r.tool_used && (
                        <Badge variant="default">
                          <Wrench className="h-3 w-3" /> {r.tool_used}
                        </Badge>
                      )}
                      {r.confidence && !r.escalated && (
                        <Badge variant={r.confidence === "high" ? "success" : r.confidence === "medium" ? "warning" : "destructive"}>
                          {r.confidence}
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">{r.provider}</td>
                </tr>
              ))}
              {rows && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-10 text-center text-sm text-muted-foreground">
                    No AI interactions logged yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
