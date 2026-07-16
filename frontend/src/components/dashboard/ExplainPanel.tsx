import { useEffect, useState } from "react";
import { X, Calculator, ListTree, GitCompareArrows } from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import type { Filters, MetricExplanation } from "@/types";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function ExplainPanel({
  metric,
  filters,
  onClose,
}: {
  metric: string;
  filters: Filters;
  onClose: () => void;
}) {
  const { current } = useSession();
  const [data, setData] = useState<MetricExplanation | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!current) return;
    setData(null);
    setError(null);
    api
      .explainMetric(current.employee_id, current.role, metric, filters)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [metric, filters, current]);

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/20 animate-fade-in" onClick={onClose} />
      <aside className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col border-l bg-card shadow-xl animate-fade-in">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <h2 className="font-semibold">Explain this metric</h2>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {error && <p className="text-sm text-destructive">{error}</p>}
          {!data && !error && (
            <div className="space-y-3">
              <Skeleton className="h-8 w-2/3" />
              <Skeleton className="h-20" />
              <Skeleton className="h-32" />
            </div>
          )}
          {data && (
            <div className="space-y-6">
              <div>
                <div className="text-sm text-muted-foreground">{data.label}</div>
                <div className="text-3xl font-semibold tabular-nums">
                  {typeof data.value === "number" ? data.value.toLocaleString() : data.value}
                </div>
              </div>

              <p className="text-sm leading-relaxed">{data.definition}</p>

              <Section icon={Calculator} title="How it's calculated">
                <code className="block rounded-md bg-muted px-3 py-2 text-xs">{data.formula}</code>
                <dl className="mt-3 space-y-1.5">
                  {data.inputs.map((inp) => (
                    <div key={inp.label} className="flex items-center justify-between text-sm">
                      <dt className="text-muted-foreground">{inp.label}</dt>
                      <dd className="font-medium tabular-nums">
                        {typeof inp.value === "number" ? inp.value.toLocaleString() : inp.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </Section>

              {data.factors?.length > 0 && (
                <Section icon={ListTree} title="Contributing factors">
                  <div className="space-y-1.5">
                    {data.factors.map((f, i) => {
                      const label = (f.label ?? f.business_unit ?? f.country) as string;
                      const value = (f.current ?? f.regrettable ?? f.attrition_pct ?? Object.values(f)[1]) as number;
                      return (
                        <div key={i} className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">{label}</span>
                          <span className="font-medium tabular-nums">
                            {typeof value === "number" ? value.toLocaleString() : value}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </Section>
              )}

              {data.comparison?.previous_value !== undefined && (
                <Section icon={GitCompareArrows} title="Period comparison">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{data.comparison.previous_period}</span>
                    <span className="font-medium tabular-nums">
                      {data.comparison.previous_value?.toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Current</span>
                    <span className="font-medium tabular-nums">
                      {typeof data.value === "number" ? data.value.toLocaleString() : data.value}
                    </span>
                  </div>
                </Section>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

function Section({ icon: Icon, title, children }: { icon: typeof Calculator; title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5" /> {title}
      </div>
      {children}
    </div>
  );
}
