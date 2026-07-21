import { useEffect, useRef, useState } from "react";
import { Sparkles, X, Send, FileText, Wrench, ShieldAlert, User } from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import { cn } from "@/lib/utils";
import type { ChatResponse } from "@/types";
import { Badge } from "@/components/ui/badge";

/**
 * AI assistant as a floating chat widget (bottom-right), rather than a nav tab.
 * A demo/POC that talks to the same governed /api/chat: policy RAG + workforce
 * analytics tool-calling, with guardrails and audit on the backend.
 */
interface Message {
  id: number;
  role: "user" | "assistant";
  text: string;
  meta?: ChatResponse;
  pending?: boolean;
}

const SUGGESTED = [
  "How many casual leave days do I get?",
  "What's our current headcount vs plan?",
  "Which business unit has the highest turnover?",
];

let mid = 0;

export function FloatingAssistant() {
  const { current } = useSession();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open]);

  async function send(text: string) {
    if (!text.trim() || busy || !current) return;
    const userMsg: Message = { id: ++mid, role: "user", text };
    const pending: Message = { id: ++mid, role: "assistant", text: "", pending: true };
    setMessages((m) => [...m, userMsg, pending]);
    setInput("");
    setBusy(true);
    try {
      const res = await api.chat(text, current.employee_id, current.role);
      setMessages((m) => m.map((x) => (x.id === pending.id ? { ...x, text: res.answer, meta: res, pending: false } : x)));
    } catch (e) {
      setMessages((m) => m.map((x) => (x.id === pending.id ? { ...x, text: `Error: ${(e as Error).message}`, pending: false } : x)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {/* Launcher */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105"
        aria-label="AI assistant"
      >
        {open ? <X className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
      </button>

      {open && (
        <div className="fixed bottom-24 right-5 z-50 flex h-[32rem] w-[24rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-xl border bg-card shadow-2xl animate-fade-in">
          {/* Header */}
          <div className="flex items-center gap-2 border-b bg-primary/5 px-4 py-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
              <Sparkles className="h-4 w-4 text-primary" />
            </span>
            <div className="leading-tight">
              <div className="text-sm font-semibold">HR Assistant</div>
              <div className="text-[11px] text-muted-foreground">Preview · policy & workforce Q&A</div>
            </div>
            <Badge variant="secondary" className="ml-auto">Beta</Badge>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
            {messages.length === 0 ? (
              <div className="pt-4 text-center">
                <p className="text-sm text-muted-foreground">Ask about HR policy or workforce analytics.</p>
                <div className="mt-4 space-y-2">
                  {SUGGESTED.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="block w-full rounded-lg border bg-background px-3 py-2 text-left text-xs transition-colors hover:bg-accent"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => <Bubble key={m.id} m={m} />)
            )}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex gap-2 border-t p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask the HR assistant…"
              disabled={busy}
              className="flex-1 rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}

function Bubble({ m }: { m: Message }) {
  const isUser = m.role === "user";
  return (
    <div className={cn("flex gap-2", isUser && "flex-row-reverse")}>
      <div className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full", isUser ? "bg-secondary" : "bg-primary/10")}>
        {isUser ? <User className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5 text-primary" />}
      </div>
      <div className={cn("max-w-[80%]", isUser && "flex flex-col items-end")}>
        <div
          className={cn(
            "rounded-2xl px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap",
            isUser
              ? "rounded-br-sm bg-primary text-primary-foreground"
              : m.meta?.escalated
                ? "rounded-bl-sm border border-destructive/30 bg-destructive/10"
                : "rounded-bl-sm bg-muted",
          )}
        >
          {m.pending ? <TypingDots /> : m.text}
        </div>
        {m.meta && !m.pending && (
          <div className="mt-1 flex flex-wrap gap-1">
            {m.meta.escalated && (
              <Badge variant="destructive"><ShieldAlert className="h-3 w-3" /> Escalated</Badge>
            )}
            {m.meta.sources?.map((s) => (
              <Badge key={s} variant="secondary"><FileText className="h-3 w-3" /> {s}</Badge>
            ))}
            {m.meta.tool_used && (
              <Badge variant="default"><Wrench className="h-3 w-3" /> {m.meta.tool_used}</Badge>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function TypingDots() {
  return (
    <span className="inline-flex gap-1 py-1">
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/60" style={{ animationDelay: `${i * 0.15}s` }} />
      ))}
    </span>
  );
}
