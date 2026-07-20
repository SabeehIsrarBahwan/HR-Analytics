import { useEffect, useRef, useState } from "react";
import { Bell, BriefcaseBusiness, MapPin, User, Lock } from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import type { NotificationsResponse } from "@/types";
import { Badge } from "@/components/ui/badge";

/**
 * Hierarchy-based vacancy alerts. Whether the current role receives alerts (and
 * which ones) is decided server-side — this component only renders what the API
 * returns: Executive/HR see org-wide vacancies, a Manager sees only their
 * business unit's, and employees receive none.
 */
export function NotificationBell() {
  const { current } = useSession();
  const [data, setData] = useState<NotificationsResponse | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!current) return;
    setOpen(false);
    api
      .notifications(current.employee_id, current.role)
      .then(setData)
      .catch(() => setData(null));
  }, [current]);

  // Close on outside click.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const count = data?.eligible ? data.count : 0;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label="Vacancy alerts"
      >
        <Bell className="h-4 w-4" />
        {count > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
            {count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 animate-fade-in rounded-lg border bg-card shadow-xl">
          <div className="flex items-center justify-between border-b px-4 py-2.5">
            <span className="text-sm font-semibold">Vacancy Alerts</span>
            {data?.eligible && (
              <Badge variant="secondary">{data.scope ? data.scope : "Organization"}</Badge>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {!data?.eligible ? (
              <IneligibleState />
            ) : data.notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                No open vacancies in your area right now.
              </div>
            ) : (
              data.notifications.map((r) => (
                <div key={r.id} className="border-b px-4 py-3 last:border-0 hover:bg-muted/40">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BriefcaseBusiness className="h-4 w-4 shrink-0 text-primary" />
                      <span className="text-sm font-medium">{r.title}</span>
                    </div>
                    {r.is_new && <Badge variant="default">New</Badge>}
                  </div>
                  <div className="mt-1.5 space-y-1 pl-6 text-xs text-muted-foreground">
                    <div>{r.business_unit} · {r.team}</div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{r.country}</span>
                      <span className="inline-flex items-center gap-1"><User className="h-3 w-3" />{r.hiring_manager}</span>
                      <Badge
                        variant={r.priority === "High" ? "warning" : "secondary"}
                        className="px-1.5 py-0"
                      >
                        {r.priority}
                      </Badge>
                    </div>
                    <div className="text-[11px] text-muted-foreground/70">
                      {r.id} · posted {r.posted_date}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {data?.eligible && (
            <div className="border-t px-4 py-2 text-[11px] text-muted-foreground/70">
              Alerts are role-based and enforced server-side.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function IneligibleState() {
  return (
    <div className="flex flex-col items-center px-6 py-8 text-center">
      <Lock className="mb-2 h-6 w-6 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">
        Vacancy alerts are sent to <span className="font-medium text-foreground">managers and senior roles</span>.
      </p>
      <p className="mt-1 text-[11px] text-muted-foreground/70">
        Your role doesn't receive open-requisition notifications.
      </p>
    </div>
  );
}
