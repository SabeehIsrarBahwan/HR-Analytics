import { useEffect, useState } from "react";
import { FileText, Lock } from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import { cn } from "@/lib/utils";
import type { Policy } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export function PoliciesPage() {
  const { current } = useSession();
  const [policies, setPolicies] = useState<Policy[] | null>(null);
  const [selected, setSelected] = useState<Policy | null>(null);

  useEffect(() => {
    if (!current) return;
    setPolicies(null);
    api.listPolicies(current.employee_id, current.role).then((ps) => {
      setPolicies(ps);
      setSelected(ps[0] ?? null);
    });
  }, [current]);

  if (!policies) {
    return (
      <div className="p-6">
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <div className="space-y-2">
          <p className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {policies.length} document{policies.length !== 1 && "s"} visible to you
          </p>
          {policies.map((p) => (
            <button
              key={p.filename}
              onClick={() => setSelected(p)}
              className={cn(
                "flex w-full items-start gap-3 rounded-lg border p-3 text-left text-sm transition-colors",
                selected?.filename === p.filename ? "border-primary bg-accent" : "bg-card hover:bg-muted",
              )}
            >
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <div className="font-medium">{p.title}</div>
                {p.visibility !== "all" && (
                  <Badge variant="warning" className="mt-1">
                    <Lock className="h-3 w-3" /> {p.visibility}
                  </Badge>
                )}
              </div>
            </button>
          ))}
        </div>

        <Card>
          <CardContent className="p-6">
            {selected ? (
              <article className="prose-sm max-w-none">
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                  {selected.content}
                </pre>
              </article>
            ) : (
              <p className="text-sm text-muted-foreground">Select a policy to read it.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
