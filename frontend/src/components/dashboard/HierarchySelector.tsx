import { useEffect, useMemo, useRef, useState } from "react";
import { Search, ChevronRight, ChevronDown, Building2, Users, Check, UserRound } from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import { cn } from "@/lib/utils";
import type { Filters, OrgNode } from "@/types";

/**
 * Signed-in user chip that doubles as the org-hierarchy picker. Clicking the
 * chip opens the reporting tree; selecting a node scopes the whole dashboard to
 * that leader's organization (applies its {business_unit?, team?} as the filter,
 * reusing the governed aggregation). The tree is role-scoped server-side
 * (Executive/HR: full org; Manager: own branch; employees: no tree — the chip
 * is then a static identity label). In production the identity comes from
 * actual SSO/login.
 */
const ROLE_LABEL: Record<string, string> = {
  executive: "Executive",
  hr: "HR",
  manager: "Manager",
  hr_admin: "HR Admin",
  employee: "Employee",
};

export function HierarchySelector({
  filters,
  onApply,
}: {
  filters: Filters;
  onApply: (scope: { business_unit?: string; team?: string }) => void;
}) {
  const { current } = useSession();
  const [root, setRoot] = useState<OrgNode | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!current) return;
    setOpen(false);
    api
      .hierarchy(current.employee_id, current.role)
      .then((res) => {
        setRoot(res.eligible ? res.root : null);
        if (res.root) {
          setExpanded(new Set([res.root.id, ...res.root.children.map((c) => c.id)]));
        }
      })
      .catch(() => setRoot(null));
  }, [current]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const isActive = (node: OrgNode) =>
    (node.scope.business_unit ?? undefined) === (filters.business_unit ?? undefined) &&
    (node.scope.team ?? undefined) === (filters.team ?? undefined);

  function select(node: OrgNode) {
    onApply(node.scope);
    setOpen(false);
  }

  const filteredRoot = useMemo(() => {
    if (!root) return null;
    const q = query.trim().toLowerCase();
    if (!q) return root;
    function prune(node: OrgNode): OrgNode | null {
      const kids = node.children.map(prune).filter(Boolean) as OrgNode[];
      const self = node.name.toLowerCase().includes(q) || node.title.toLowerCase().includes(q);
      if (self || kids.length) return { ...node, children: kids };
      return null;
    }
    return prune(root);
  }, [root, query]);

  const effectiveExpanded = query.trim() ? null : expanded;
  const eligible = !!root;
  const roleLabel = ROLE_LABEL[current?.role ?? ""] ?? current?.role ?? "";

  return (
    <div className="relative" ref={ref}>
      {/* Signed-in user chip — also the trigger for the org hierarchy */}
      <button
        onClick={() => eligible && setOpen((o) => !o)}
        className={cn(
          "flex items-center gap-2 rounded-md border bg-background px-2.5 py-1.5 transition-colors",
          eligible ? "cursor-pointer hover:bg-muted" : "cursor-default",
        )}
        title={eligible ? "View your organization hierarchy" : "Signed-in user"}
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10">
          <UserRound className="h-3.5 w-3.5 text-primary" />
        </span>
        <span className="text-sm font-medium leading-tight">{current?.name ?? "—"}</span>
        {current && <span className="text-[11px] text-muted-foreground">{roleLabel}</span>}
        {eligible && (
          <ChevronDown className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform", open && "rotate-180")} />
        )}
      </button>

      {open && eligible && (
        <div className="absolute left-0 z-50 mt-2 w-80 animate-fade-in rounded-lg border bg-card shadow-xl">
          <div className="border-b px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/80">
            Organization hierarchy
          </div>
          <div className="border-b p-2">
            <div className="flex items-center gap-2 rounded-md border bg-background px-2">
              <Search className="h-3.5 w-3.5 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search people…"
                className="h-8 w-full bg-transparent text-sm outline-none"
              />
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto p-1.5">
            <button
              onClick={() => {
                onApply({});
                setOpen(false);
              }}
              className={cn(
                "mb-1 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium",
                !filters.business_unit && !filters.team
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              <Building2 className="h-3.5 w-3.5" />
              Whole organization
              {!filters.business_unit && !filters.team && <Check className="ml-auto h-3.5 w-3.5" />}
            </button>

            {filteredRoot && (
              <TreeNode
                node={filteredRoot}
                depth={0}
                expanded={effectiveExpanded}
                toggle={(id) =>
                  setExpanded((prev) => {
                    const next = new Set(prev);
                    next.has(id) ? next.delete(id) : next.add(id);
                    return next;
                  })
                }
                isActive={isActive}
                onSelect={select}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function TreeNode({
  node,
  depth,
  expanded,
  toggle,
  isActive,
  onSelect,
}: {
  node: OrgNode;
  depth: number;
  expanded: Set<string> | null;
  toggle: (id: string) => void;
  isActive: (n: OrgNode) => boolean;
  onSelect: (n: OrgNode) => void;
}) {
  const hasKids = node.children.length > 0;
  const isOpen = expanded === null ? true : expanded.has(node.id);
  const active = isActive(node);

  return (
    <div>
      <div
        className={cn(
          "flex items-center gap-1 rounded-md pr-2 text-sm",
          active ? "bg-accent text-accent-foreground" : "hover:bg-muted",
        )}
        style={{ paddingLeft: `${depth * 14}px` }}
      >
        {hasKids ? (
          <button
            onClick={() => toggle(node.id)}
            className="flex h-6 w-6 items-center justify-center text-muted-foreground"
            aria-label="Toggle"
          >
            <ChevronRight className={cn("h-3.5 w-3.5 transition-transform", isOpen && "rotate-90")} />
          </button>
        ) : (
          <span className="inline-block h-6 w-6" />
        )}
        <button onClick={() => onSelect(node)} className="flex flex-1 items-center gap-2 py-1.5 text-left">
          {depth === 0 ? <Building2 className="h-3.5 w-3.5 text-primary" /> : <Users className="h-3.5 w-3.5 text-muted-foreground" />}
          <span className="flex-1">
            <span className={cn("block leading-tight", active ? "font-semibold" : "font-medium")}>{node.name}</span>
            <span className="block text-[11px] leading-tight text-muted-foreground">{node.title}</span>
          </span>
          <span className="text-[11px] tabular-nums text-muted-foreground">{node.headcount}</span>
          {active && <Check className="h-3.5 w-3.5" />}
        </button>
      </div>

      {hasKids && isOpen && (
        <div>
          {node.children.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              expanded={expanded}
              toggle={toggle}
              isActive={isActive}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}
