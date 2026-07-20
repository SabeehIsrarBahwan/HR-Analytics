import { useEffect, useState } from "react";
import { BriefcaseBusiness, MapPin, User } from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import type { NotificationsResponse } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

/**
 * Dashboard card listing the open vacancies this role is alerted to. Renders
 * nothing for roles that don't receive vacancy alerts (employees) — the server
 * returns eligible=false and no requisition data.
 */
export function OpenVacanciesCard() {
  const { current } = useSession();
  const [data, setData] = useState<NotificationsResponse | null>(null);

  useEffect(() => {
    if (!current) return;
    setData(null);
    api.notifications(current.employee_id, current.role).then(setData).catch(() => setData(null));
  }, [current]);

  if (!data || !data.eligible) return null; // hidden for ineligible roles

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <BriefcaseBusiness className="h-4 w-4 text-primary" /> Open Vacancies
        </CardTitle>
        <Badge variant="secondary">
          {data.count} · {data.scope ? data.scope : "Organization"}
        </Badge>
      </CardHeader>
      <CardContent>
        {data.notifications.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No open vacancies in your area right now.
          </p>
        ) : (
          <div className="space-y-3">
            {data.notifications.map((r) => (
              <div key={r.id} className="rounded-lg border bg-background/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{r.title}</span>
                  <div className="flex items-center gap-1.5">
                    {r.is_new && <Badge variant="default">New</Badge>}
                    <Badge variant={r.priority === "High" ? "warning" : "secondary"}>{r.priority}</Badge>
                  </div>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>{r.business_unit} · {r.team}</span>
                  <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{r.country}</span>
                  <span className="inline-flex items-center gap-1"><User className="h-3 w-3" />{r.hiring_manager}</span>
                  <span className="text-[11px] text-muted-foreground/70">{r.id}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
