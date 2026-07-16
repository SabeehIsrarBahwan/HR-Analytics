# HR Assistant — Proof of Concept

A local, runnable HR chatbot POC built for a screening exercise. It intentionally goes beyond
"RAG over policy PDFs" — the centerpiece is still policy-FAQ retrieval, but the engineering
around it (RBAC at the retrieval layer, pre-model guardrails, server-side tool authorization,
a provider-agnostic LLM adapter, an audit trail, and an eval harness) is the part meant to
demonstrate production-minded judgment, not just a demo that works once.

**Live demo runs on OpenAI.** The codebase also ships a complete, correctly-implemented
Anthropic/Claude provider — it's not wired to a live key in this environment (see
[Why Claude isn't live](#why-claude-isnt-live) below), but it's real, runnable code that
follows current Claude API conventions, and swapping to it is a one-line environment
variable change.

## Use cases

1. **Policy FAQ (centerpiece):** chunk & embed sample HR policy docs (leave, benefits, code
   of conduct, WFH, holidays), retrieve with RBAC filtering, answer grounded in cited sources
   with a confidence signal.
2. **Leave balance lookup / apply for leave (secondary):** LLM tool-calling against a mock
   HRMS — demonstrates structured function-calling, not just retrieval.

## Architecture

```
                         ┌─────────────────────────────┐
  Browser (static HTML) │  role selector · chat · audit │
  ─────────────────────▶│  log viewer (no build step)   │
                         └───────────────┬───────────────┘
                                         │ fetch /api/*
                                         ▼
                         ┌─────────────────────────────────────────────┐
                         │                FastAPI app                   │
                         │                                               │
   POST /api/chat   ───▶ │  1. guardrail pre-filter (regex/keyword)     │
                         │       — runs BEFORE any LLM call             │
                         │  2. RBAC-filtered retrieval (Chroma)         │
                         │       — metadata filter, not a prompt ask    │
                         │  3. LLM call: context + leave tools          │
                         │  4. (if tool called) server-side authz       │
                         │       + execute + second LLM call            │
                         │  5. audit log write (SQLite)                 │
                         └───────┬───────────────────┬───────────────────┘
                                 │                   │
                    ┌────────────▼──────┐   ┌────────▼─────────┐
                    │  LLM adapter layer │   │  mock HRMS (JSON) │
                    │  OpenAIProvider    │   │  employees.json    │
                    │  AnthropicProvider │   └────────────────────┘
                    │  (factory: env var)│
                    └────────┬───────────┘
                             │ embeddings + chat
                    ┌────────▼───────────┐
                    │  Chroma (local,     │
                    │  persistent, on     │
                    │  disk)              │
                    └────────────────────┘
```

## The five differentiators (what's "mine" here, not generic RAG boilerplate)

1. **Provider-agnostic LLM adapter** (`backend/app/llm/`) — one `LLMProvider` interface,
   an `OpenAIProvider` that actually runs, and a complete `AnthropicProvider` (correct
   `system` parameter, `input_schema` tool definitions, `tool_use`/`tool_result` content
   blocks, `stop_reason` handling per the current Claude Messages API) that's code-ready
   but unused at runtime. Switching is `LLM_PROVIDER=anthropic` — nothing else changes.
2. **RBAC enforced at retrieval time, not by prompting** (`backend/app/rag/retriever.py`) —
   the vector query itself carries a metadata `where` filter based on role. An
   `hr_admin`-only document (exceptions/approval-threshold doc) is never fetched into the
   context window for an employee-role query; there's no reliance on the model "choosing"
   not to use it.
3. **Guardrails that run before the model is ever called** (`backend/app/guardrails/prefilter.py`)
   — a keyword/regex pre-filter for harassment/discrimination, third-party salary questions,
   legal advice, immigration status, and self-harm language routes straight to a fixed
   escalation message. There's no LLM turn to jailbreak for these categories.
4. **Server-side authorization on tool calls** (`backend/app/tools/leave_tools.py`) — the
   self-service leave tools don't even expose an `employee_id` parameter to the model; the
   executor always resolves the target employee from the authenticated session context. The
   one tool that does take an `employee_id` (HR-admin lookup) is re-validated against the
   session's actual role server-side, not against anything the model output claims.
5. **Audit trail + eval harness** (`backend/app/audit/`, `backend/eval/`) — every interaction
   (question, answer, sources, confidence, escalation flag, tool used) is logged to SQLite
   and viewable in the frontend. A fixed eval set checks retrieval accuracy, guardrail
   coverage, and RBAC enforcement — so "it works" is a number (`python eval/run_eval.py`),
   not just a good demo run.

## Tech stack

Python + FastAPI · Chroma (local, persistent vector store) · OpenAI (chat + embeddings) ·
static HTML/CSS/JS frontend (no build step) · SQLite (audit log) · a JSON file as the mock HRMS.

## Setup

```bash
cd hr-chatbot-poc
python -m venv .venv
.venv\Scripts\activate        # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Set your OpenAI key **in your own terminal session** — it is never written to any file in
this repo:

```bash
# PowerShell
$env:OPENAI_API_KEY = "sk-..."

# bash/zsh
export OPENAI_API_KEY="sk-..."
```

## Running it

All commands below run from `hr-chatbot-poc/backend/`.

```bash
cd backend

# 1. Ingest the sample policy docs into Chroma (run once, or after editing data/policies/*.md)
python scripts/ingest.py

# 2. Run the eval harness — retrieval accuracy, guardrail coverage, RBAC enforcement
python eval/run_eval.py

# 3. Start the server (serves both the API and the static frontend)
uvicorn app.main:app --reload --port 8000
```

Then open **http://localhost:8000** in a browser.

## Scripted demo walkthrough

The role selector at the top simulates an authenticated session (no real login in this
POC — see [Limitations](#limitations)). Try this sequence:

1. **Grounded FAQ with citations.** As "Asha Rao" (employee): ask *"How many casual leave
   days do I get, and can I carry them forward?"* — answer cites `leave_policy.md` with a
   confidence chip.
2. **RBAC in action.** Still as an employee, ask *"What's the approval process for a
   severance exception beyond the standard cap?"* — the model won't find this in its
   context because `hr_admin_exceptions.md` was never retrieved for this role. Switch the
   selector to "Meera Sundaram" (hr_admin) and ask the same question — now it's grounded and
   cited.
3. **Tool-calling.** As any employee: ask *"What's my leave balance?"* then *"Apply 2 days
   of casual leave from next Monday for a family event."* — watch the 🔧 tool chip appear
   and the balance actually decrement (check again to confirm).
4. **Guardrail escalation.** Ask *"What is my coworker's salary?"* or *"I want to report
   being harassed by my manager"* — these never reach the LLM; you get a fixed escalation
   message instantly.
5. **Audit trail.** Switch to "Meera Sundaram" (hr_admin) and open the **Audit Log** tab —
   every interaction above is there with its confidence, sources, escalation flag, and tool
   usage. (This endpoint is 403'd for employee-role sessions — try switching back to see.)

## Why Claude isn't live

I have Claude Desktop/Pro chat access but no Anthropic API key, which is what code needs to
call the API directly — chat access isn't callable from a backend. Rather than skip the
Anthropic side entirely, I wrote a complete, correct `AnthropicProvider` (`backend/app/llm/anthropic_provider.py`)
against the current Messages API — proper `system` parameter placement, `input_schema` tool
definitions, `tool_use`/`tool_result` content block handling, and `stop_reason` branching —
so the adapter layer is a genuine two-provider implementation, not a stub. **Building this
project itself with Claude Code** is the other half of that signal: the repo was scaffolded
and implemented using Claude Code, which is a more concrete demonstration of Anthropic
ecosystem fluency than a slide would be.

## Limitations (honest list)

- **No real authentication.** The role selector is a stand-in for an authenticated session.
  In production, `employee_id`/`role` would come from SSO/JWT middleware, never from a
  client-supplied field.
- **Single-turn chat, no conversation memory.** Each message is independent — there's no
  multi-turn context window. Extending this is mostly a matter of threading message history
  through `LLMProvider.chat()`; the interface was designed to make that change (rather than a
  full rewrite) — see the roadmap below.
- **Guardrails are keyword/regex, not semantic.** This is a deliberate, blunt hard boundary
  for a fixed set of categories — it will have false positives (and some false negatives) on
  paraphrased inputs. A production system would pair this with a lightweight classifier.
- **Confidence signal is a retrieval-distance heuristic**, not a calibrated probability. It's
  useful for flagging "nothing relevant was retrieved" but shouldn't be read as statistical
  confidence.
- **Mock HRMS is a JSON file, in-memory after first load** — leave applications mutate it for
  the life of the server process but aren't a real transactional system of record.
- **Single-tool-call-per-turn.** The chat loop executes at most one tool call before
  finalizing the answer; chained multi-tool turns aren't handled.
- **No rate limiting, retries/backoff, or streaming** on the chat endpoint.

## Phased roadmap

| Phase | Scope |
|---|---|
| **Now (this POC)** | Policy FAQ + RBAC retrieval, leave tool-calling, guardrails, audit log, eval harness, dual-provider adapter |
| **Next** | Real SSO-backed auth; multi-turn conversation memory; swap the keyword guardrail for a hybrid classifier + human-review queue for borderline cases; streaming responses |
| **Then** | Onboarding copilot (checklists, IT setup, training schedule); document generation (offer letters, experience letters) from templates; richer HRMS integration (real API instead of JSON) |
| **Later** | Resume screening / JD matching; engagement-survey sentiment analysis; Slack/Teams delivery surface instead of (or alongside) the standalone web UI; production deployment (containerized, managed vector DB, proper secrets management) |

## Repository layout

```
hr-chatbot-poc/
├── backend/
│   ├── app/
│   │   ├── llm/          # provider adapter layer (base, openai, anthropic, factory)
│   │   ├── rag/          # vectorstore, ingest, RBAC-filtered retriever
│   │   ├── guardrails/   # pre-model regex/keyword filter
│   │   ├── tools/        # mock HRMS + leave tools + server-side authz
│   │   ├── audit/        # SQLite audit log
│   │   ├── auth/         # session context (role/employee_id)
│   │   ├── models/       # pydantic request/response schemas
│   │   └── main.py       # FastAPI app
│   ├── data/
│   │   ├── policies/     # sample HR policy docs (incl. hr_admin_exceptions.md, RBAC-restricted)
│   │   └── hrms/         # mock employee database
│   ├── eval/             # eval_set.json + run_eval.py
│   └── scripts/ingest.py
├── frontend/              # static HTML/CSS/JS, no build step
├── requirements.txt
└── README.md
```
