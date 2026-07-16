import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ShieldAlert, Lock, Wrench, FileText } from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import type { AuditRow } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function AuditPage() {
  const { current } = useSession();
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!current) return;
    setError(null);
    setRows(null);
    api
      .auditLog(current.employee_id, current.role)
      .then(setRows)
      .catch((e) => setError(e.message));
  }, [current]);

  useEffect(() => {
    load();
  }, [load]);

  if (current?.role !== "hr_admin") {
    return (
      <div className="p-6">
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Lock className="mb-3 h-8 w-8 text-muted-foreground" />
            <h2 className="text-lg font-semibold">Audit log is restricted</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              The interaction audit trail contains all users' questions and is available only to
              the HR Admin role. Switch the session (top-right) to Meera Sundaram (HR Admin) to view it.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {error ? error : rows ? `${rows.length} logged interaction${rows.length !== 1 ? "s" : ""}` : "Loading…"}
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
                        <Badge
                          variant={
                            r.confidence === "high"
                              ? "success"
                              : r.confidence === "medium"
                                ? "warning"
                                : "destructive"
                          }
                        >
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
                    No interactions logged yet. Ask the Copilot something to populate the trail.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
