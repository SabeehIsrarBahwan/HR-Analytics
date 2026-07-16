import { useEffect, useRef, useState } from "react";
import {
  Send,
  Sparkles,
  FileText,
  Wrench,
  ShieldAlert,
  Plus,
  User,
  BarChart3,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import { cn } from "@/lib/utils";
import type { ChatResponse, Policy } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface Message {
  id: number;
  role: "user" | "assistant";
  text: string;
  meta?: ChatResponse;
  pending?: boolean;
}

const SUGGESTED = [
  { icon: FileText, text: "How many casual leave days do I get per year?" },
  { icon: BarChart3, text: "What is our current headcount vs board approved?" },
  { icon: BarChart3, text: "Which countries are below approved staffing?" },
  { icon: FileText, text: "What is our work from home policy?" },
];

const CONFIDENCE_VARIANT: Record<string, "success" | "warning" | "destructive"> = {
  high: "success",
  medium: "warning",
  low: "destructive",
};

let msgId = 0;

export function CopilotPage() {
  const { current } = useSession();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [policies, setPolicies] = useState<Record<string, Policy>>({});
  const [viewer, setViewer] = useState<Policy | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!current) return;
    api
      .listPolicies(current.employee_id, current.role)
      .then((ps) => setPolicies(Object.fromEntries(ps.map((p) => [p.filename, p]))))
      .catch(() => setPolicies({}));
  }, [current]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function send(text: string) {
    if (!text.trim() || busy || !current) return;
    const userMsg: Message = { id: ++msgId, role: "user", text };
    const pendingMsg: Message = { id: ++msgId, role: "assistant", text: "", pending: true };
    setMessages((m) => [...m, userMsg, pendingMsg]);
    setInput("");
    setBusy(true);
    try {
      const res = await api.chat(text, current.employee_id, current.role);
      setMessages((m) =>
        m.map((msg) =>
          msg.id === pendingMsg.id ? { ...msg, text: res.answer, meta: res, pending: false } : msg,
        ),
      );
    } catch (e) {
      setMessages((m) =>
        m.map((msg) =>
          msg.id === pendingMsg.id
            ? { ...msg, text: `Error: ${(e as Error).message}`, pending: false }
            : msg,
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full">
      <div className="flex flex-1 flex-col">
        {/* Header row */}
        <div className="flex items-center justify-between border-b px-6 py-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Sparkles className="h-4 w-4 text-primary" />
            Ask about HR policies or workforce analytics — the Copilot routes automatically.
          </div>
          <Button variant="outline" size="sm" onClick={() => setMessages([])} disabled={!messages.length}>
            <Plus className="h-4 w-4" /> New chat
          </Button>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-6">
          {messages.length === 0 ? (
            <EmptyState onPick={send} />
          ) : (
            <div className="mx-auto max-w-3xl space-y-6">
              {messages.map((m) => (
                <MessageBubble key={m.id} message={m} policies={policies} onOpenSource={setViewer} />
              ))}
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="border-t p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="mx-auto flex max-w-3xl gap-2"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask the HR Copilot…"
              disabled={busy}
            />
            <Button type="submit" disabled={busy || !input.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </div>

      {/* Retrieved-document viewer drawer */}
      {viewer && <DocViewer policy={viewer} onClose={() => setViewer(null)} />}
    </div>
  );
}

function EmptyState({ onPick }: { onPick: (t: string) => void }) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center pt-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
        <Sparkles className="h-6 w-6 text-primary" />
      </div>
      <h2 className="mt-4 text-xl font-semibold">How can I help with HR today?</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Grounded answers with citations, or live workforce analytics — try one of these:
      </p>
      <div className="mt-6 grid w-full gap-3 sm:grid-cols-2">
        {SUGGESTED.map(({ icon: Icon, text }) => (
          <button
            key={text}
            onClick={() => onPick(text)}
            className="flex items-start gap-3 rounded-lg border bg-card p-4 text-left text-sm transition-colors hover:bg-accent"
          >
            <Icon className="h-4 w-4 mt-0.5 text-primary shrink-0" />
            <span>{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function MessageBubble({
  message,
  policies,
  onOpenSource,
}: {
  message: Message;
  policies: Record<string, Policy>;
  onOpenSource: (p: Policy) => void;
}) {
  const isUser = message.role === "user";
  return (
    <div className={cn("flex gap-3", isUser && "flex-row-reverse")}>
      <div
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
          isUser ? "bg-secondary" : "bg-primary/10",
        )}
      >
        {isUser ? <User className="h-4 w-4" /> : <Sparkles className="h-4 w-4 text-primary" />}
      </div>
      <div className={cn("max-w-[80%]", isUser && "flex flex-col items-end")}>
        <div
          className={cn(
            "rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap",
            isUser
              ? "bg-primary text-primary-foreground rounded-br-sm"
              : message.meta?.escalated
                ? "bg-destructive/10 text-foreground border border-destructive/30 rounded-bl-sm"
                : "bg-muted rounded-bl-sm",
          )}
        >
          {message.pending ? <TypingDots /> : message.text}
        </div>
        {message.meta && !message.pending && <MetaRow meta={message.meta} policies={policies} onOpenSource={onOpenSource} />}
      </div>
    </div>
  );
}

function MetaRow({
  meta,
  policies,
  onOpenSource,
}: {
  meta: ChatResponse;
  policies: Record<string, Policy>;
  onOpenSource: (p: Policy) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      {meta.escalated && (
        <Badge variant="destructive">
          <ShieldAlert className="h-3 w-3" /> Escalated to HR
        </Badge>
      )}
      {meta.sources.map((s) => {
        const policy = policies[s];
        return (
          <button key={s} onClick={() => policy && onOpenSource(policy)} disabled={!policy}>
            <Badge variant="secondary" className={policy ? "cursor-pointer hover:bg-secondary/70" : ""}>
              <FileText className="h-3 w-3" /> {policy?.title ?? s}
            </Badge>
          </button>
        );
      })}
      {meta.tool_used && (
        <Badge variant="default">
          <Wrench className="h-3 w-3" /> {meta.tool_used}
        </Badge>
      )}
      {meta.confidence && !meta.escalated && (
        <Badge variant={CONFIDENCE_VARIANT[meta.confidence] ?? "secondary"}>
          confidence: {meta.confidence}
        </Badge>
      )}
    </div>
  );
}

function TypingDots() {
  return (
    <span className="inline-flex gap-1 py-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60 animate-bounce"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </span>
  );
}

function DocViewer({ policy, onClose }: { policy: Policy; onClose: () => void }) {
  return (
    <div className="hidden lg:flex w-96 shrink-0 flex-col border-l bg-card animate-fade-in">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <FileText className="h-4 w-4 text-primary" />
          {policy.title}
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-muted-foreground">
          {policy.content}
        </pre>
      </div>
    </div>
  );
}
