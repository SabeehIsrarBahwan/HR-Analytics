import { useEffect, useRef, useState } from "react";
import { Bell, BriefcaseBusiness, Check, CheckCheck, Lock } from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import { cn } from "@/lib/utils";
import type { NotificationsResponse, Requisition } from "@/types";

/**
 * Hierarchy-based vacancy alerts with per-user read receipts.
 *
 * WHO receives an alert is decided server-side (Executive/HR org-wide, a Manager
 * for their own business unit, employees never). Read/unread state is tracked
 * per user in the browser (localStorage); the bell badge counts only unread.
 * Each alert is a simple notification: title, a short message, and a
 * "Mark as read" action, plus an overall "Mark all read".
 */
function readKey(employeeId: string) {
  return `helixa-read-vacancies:${employeeId}`;
}
function loadRead(employeeId: string): Set<string> {
  try {
    return new Set<string>(JSON.parse(localStorage.getItem(readKey(employeeId)) || "[]"));
  } catch {
    return new Set();
  }
}
function saveRead(employeeId: string, ids: Set<string>) {
  try {
    localStorage.setItem(readKey(employeeId), JSON.stringify([...ids]));
  } catch {
    /* ignore */
  }
}

function notifiedLine(r: Requisition): string {
  if (!r.notified?.length) return "";
  const parts = r.notified.map((n) => (n.role === "Manager" ? `Manager (${n.scope})` : n.role));
  return `Notified: ${parts.join(" · ")}`;
}

export function NotificationBell() {
  const { current } = useSession();
  const [data, setData] = useState<NotificationsResponse | null>(null);
  const [open, setOpen] = useState(false);
  const [read, setRead] = useState<Set<string>>(new Set());
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!current) return;
    setOpen(false);
    setRead(loadRead(current.employee_id));
    api
      .notifications(current.employee_id, current.role)
      .then(setData)
      .catch(() => setData(null));
  }, [current]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function markRead(id: string) {
    if (!current) return;
    setRead((prev) => {
      const next = new Set(prev).add(id);
      saveRead(current.employee_id, next);
      return next;
    });
  }
  function markAllRead() {
    if (!current || !data) return;
    const next = new Set(read);
    data.notifications.forEach((n) => next.add(n.id));
    saveRead(current.employee_id, next);
    setRead(next);
  }

  const notifications = data?.eligible ? data.notifications : [];
  const unread = notifications.filter((n) => !read.has(n.id)).length;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label="Open position alerts"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[22rem] animate-fade-in rounded-lg border bg-card shadow-xl">
          <div className="flex items-center justify-between border-b px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">Open Position Alerts</span>
              {data?.eligible && unread > 0 && (
                <span className="rounded-full bg-destructive/15 px-1.5 text-[10px] font-semibold text-destructive">
                  {unread} new
                </span>
              )}
            </div>
            {data?.eligible && unread > 0 && (
              <button
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[26rem] overflow-y-auto">
            {!data?.eligible ? (
              <IneligibleState />
            ) : notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                No open positions in your area right now.
              </div>
            ) : (
              notifications.map((r) => {
                const isRead = read.has(r.id);
                return (
                  <div
                    key={r.id}
                    className={cn(
                      "border-b px-4 py-3 last:border-0 transition-colors",
                      !isRead && "bg-primary/[0.04]",
                    )}
                  >
                    {/* Line 1 — title */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {!isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="unread" />}
                        <BriefcaseBusiness className={cn("h-4 w-4 shrink-0", isRead ? "text-muted-foreground" : "text-primary")} />
                        <span className={cn("text-sm", isRead ? "font-medium text-muted-foreground" : "font-semibold")}>
                          New opening: {r.title}
                        </span>
                      </div>
                    </div>

                    {/* Lines 2–3 — message */}
                    <p className="mt-1 pl-6 text-xs leading-relaxed text-muted-foreground">
                      A {r.grade} role is open in {r.business_unit} · {r.team} ({r.country}).
                      <br />
                      Hiring manager: {r.hiring_manager} · {r.priority} priority · {r.id}
                    </p>

                    {notifiedLine(r) && (
                      <p className="mt-1 pl-6 text-[11px] text-muted-foreground/60">{notifiedLine(r)}</p>
                    )}

                    {/* Per-item read control */}
                    <div className="mt-2 flex justify-end pl-6">
                      {isRead ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Check className="h-3.5 w-3.5" /> Read
                        </span>
                      ) : (
                        <button
                          onClick={() => markRead(r.id)}
                          className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary/5"
                        >
                          <Check className="h-3.5 w-3.5" /> Mark as read
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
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
        Open-position alerts are sent to <span className="font-medium text-foreground">managers and senior roles</span>.
      </p>
      <p className="mt-1 text-[11px] text-muted-foreground/70">
        Your role doesn't receive open-requisition notifications.
      </p>
    </div>
  );
}
