# Helixa — Enterprise HR Operations Copilot (POC)

A local, runnable proof-of-concept for an **enterprise HR AI Copilot**: a modern workforce
dashboard with an embedded AI assistant that answers **both** HR *policy* questions (grounded
RAG with citations) **and** workforce *analytics* questions (structured tool-calling over
planning data) — routing between the two automatically, in one conversation.

It is built to look and behave like something a biotech/enterprise HR function would actually
use (think Workday / SAP SuccessFactors / Microsoft Copilot), while the engineering underneath
demonstrates production-minded judgment: a provider-agnostic LLM layer, RBAC enforced at the
data layer, pre-model guardrails, server-side tool authorization, a full audit trail, and an
eval harness.

> **On the live demo running on OpenAI:** the demo uses OpenAI purely because that's the API
> key available here. The codebase was deliberately designed provider-agnostic, and it ships a
> **complete, current-conventions Anthropic/Claude adapter** that is production-ready but
> inactive without an `ANTHROPIC_API_KEY`. Switching providers is a one-line env-var change.
> See [Provider abstraction](#provider-abstraction). This project was itself built with Claude
> Code — the Anthropic adapter and this design are the intended signal of Claude-ecosystem
> familiarity.

---

## What it does

| Capability | How | Where |
|---|---|---|
| **Policy FAQ** (leave, benefits, conduct, WFH, holidays) | RAG over embedded policy docs, grounded + cited, with a confidence signal | `backend/app/rag/` |
| **Workforce analytics** (headcount, gaps, pipeline, attrition, budget, forecast) | LLM tool-calling over a structured workforce dataset | `backend/app/analytics/`, `backend/app/tools/analytics_tools.py` |
| **Leave self-service** (balance, apply) | LLM tool-calling with server-side identity | `backend/app/tools/leave_tools.py` |
| **Executive dashboard** | React + Recharts widgets fed by dashboard APIs | `frontend/`, `backend/app/main.py` `/api/dashboard/*` |
| **Automatic routing** | Both RAG context and all tools are offered every turn; the model decides RAG vs analytics vs leave | `backend/app/main.py` `_system_prompt` + `tools/registry.py` |

Ask *"How many casual leave days do I get?"* → policy RAG. Ask *"Which business unit has the
highest regrettable attrition?"* → analytics tool. Same chat box, no mode switch.

---

## Architecture

```
┌───────────────────────────────────────────────────────────────────────────┐
│  React + Vite + TypeScript + Tailwind + shadcn-style UI + Recharts          │
│  ┌────────────┬────────────┬───────────┬──────────────┬──────────────────┐ │
│  │ Dashboard  │ AI Copilot │ Policies  │ Audit Logs   │ Settings         │ │
│  │ KPIs+charts│ chat+cites │ doc viewer│ (hr_admin)   │ provider/role    │ │
│  └────────────┴────────────┴───────────┴──────────────┴──────────────────┘ │
└───────────────────────────────┬───────────────────────────────────────────┘
                                 │  /api/* (fetch; Vite proxy in dev,
                                 │          served from dist in prod)
                                 ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                              FastAPI backend                                │
│                                                                             │
│  POST /api/chat                          GET /api/dashboard/*               │
│    1. guardrail pre-filter  ◀── before any LLM call                         │
│    2. RBAC-filtered RAG retrieval (Chroma metadata `where`)                 │
│    3. LLM call w/ policy context + unified tool registry                    │
│    4. tool call → server-side authorized execute → 2nd LLM call             │
│    5. audit log write (SQLite) — always                                     │
│                                                                             │
│  ┌────────────────────┐  ┌──────────────────┐  ┌────────────────────────┐  │
│  │ LLM adapter layer  │  │ RAG pipeline     │  │ Analytics pipeline     │  │
│  │ OpenAIProvider  ●  │  │ ingest → Chroma  │  │ queries over           │  │
│  │ AnthropicProvider ○│  │ RBAC retriever   │  │ workforce.json         │  │
│  │ (factory: env var) │  │ confidence score │  │ (dashboard + tools)    │  │
│  └────────────────────┘  └──────────────────┘  └────────────────────────┘  │
│  ┌────────────────────┐  ┌──────────────────┐  ┌────────────────────────┐  │
│  │ guardrails         │  │ tools + registry │  │ audit (SQLite)         │  │
│  │ (pre-LLM regex)    │  │ + server-side    │  │ auth/session (RBAC)    │  │
│  │                    │  │   authorization  │  │                        │  │
│  └────────────────────┘  └──────────────────┘  └────────────────────────┘  │
│                                                                             │
│   ● active in demo   ○ code-ready, inactive without ANTHROPIC_API_KEY       │
└───────────────────────────────────────────────────────────────────────────┘
```

### Frontend architecture

- **React 18 + Vite + TypeScript**, **Tailwind CSS** with shadcn/ui-style design tokens
  (HSL CSS variables, light/dark themes), **Lucide** icons, **Recharts** for all charts.
- No router dependency — a lightweight state-based page switch keeps the bundle lean; the
  SPA is served as static assets from `frontend/dist` by FastAPI in production.
- `src/hooks/useSession.tsx` holds the simulated authenticated identity (employee + role) and
  threads it into every API call; `useTheme.ts` handles dark/light.
- Charts resolve their colors from the live CSS theme variables (`charts/chartTheme.ts`) so
  they stay consistent across theme toggles without hardcoded hex per chart.
- Pages: `DashboardPage` (KPIs, trend, distributions, funnel, attrition, budget, forecast,
  staffing gaps, AI Insights), `CopilotPage` (chat with citations, confidence, tool badge,
  retrieved-doc viewer, suggested prompts, typing animation, session history), `PoliciesPage`,
  `AuditPage` (hr_admin only), `SettingsPage`.

### Backend architecture

FastAPI app (`backend/app/main.py`) composed of focused modules:

- `llm/` — provider abstraction (`base.py` interface, `openai_provider.py`,
  `anthropic_provider.py`, `factory.py`).
- `rag/` — `ingest.py` (chunk + embed with visibility metadata), `vectorstore.py` (Chroma),
  `retriever.py` (RBAC metadata filter + confidence).
- `analytics/` — `store.py` (load `workforce.json`), `queries.py` (pure metric functions
  shared by dashboard APIs **and** LLM tools).
- `tools/` — `leave_tools.py`, `analytics_tools.py`, `registry.py` (aggregate + dispatch),
  `hrms.py` (mock HR system-of-record).
- `guardrails/prefilter.py`, `audit/db.py`, `auth/session.py`, `models/schemas.py`.

---

## RAG pipeline

1. **Ingest** (`scripts/ingest.py` → `rag/ingest.py`): each policy Markdown doc is split into
   ~700-char overlapping chunks and embedded (OpenAI `text-embedding-3-small`) into a local,
   persistent **Chroma** collection. Each chunk carries a `visibility` metadata tag parsed
   from the doc header (`all` or `hr_admin_only`).
2. **Retrieve** (`rag/retriever.py`): the query is embedded and searched with a Chroma
   metadata **`where` filter derived from the caller's role** — see [RBAC](#rbac).
3. **Confidence**: a heuristic bucket (high/medium/low) from the top match's embedding
   distance, surfaced in the UI and logged. Flags "nothing relevant retrieved" honestly rather
   than implying calibrated probability.
4. **Answer**: retrieved chunks become the policy context in the system prompt; the model is
   instructed to answer only from context and cite the source document.

## Analytics pipeline

`analytics/queries.py` is the single source of truth for every workforce number. Pure,
deterministic functions (headcount summary, breakdown by dimension, hiring pipeline, open
roles, attrition breakdown + per-BU ranking, budget, forecast, headcount trend, staffing
gaps) read the structured `workforce.json`. **The same functions feed both** the dashboard
widget APIs and the analytics LLM tools, so a figure on a chart and a figure the Copilot
quotes are computed identically.

## Tool calling & automatic routing

On every chat turn the model is given (a) the retrieved policy context and (b) the full set of
tools it's allowed to use, via `tools/registry.py`. It routes itself:

- policy question → answer from context (no tool);
- analytics question → call an analytics tool (`get_headcount_metrics`,
  `get_headcount_breakdown`, `get_staffing_gaps`, `get_attrition_analysis`, …);
- "my leave balance" / "apply for leave" → call a leave tool.

The backend executes at most one tool call per turn, feeds the result back, and gets the final
natural-language answer. The tool used is shown as a badge in the UI and recorded in the audit
log.

## Guardrails

`guardrails/prefilter.py` runs a keyword/regex check **before any LLM call**. Harassment/
discrimination, third-party salary questions, legal advice, immigration status, and self-harm
language route straight to a fixed, category-appropriate escalation message — there is no model
turn to jailbreak for these categories. Every escalation is logged and appears in the audit
log flagged with its category. (Deliberately a blunt hard boundary; a production system would
add a semantic classifier + human-review queue — see [roadmap](#future-roadmap).)

## RBAC

Authorization is enforced **server-side, at the data layer** — never by asking the model to
behave, and never trusting model output for identity:

- **Policy retrieval**: the Chroma query carries a `visibility` metadata filter by role, so an
  `hr_admin_only` doc is never even fetched into an employee's context window.
- **Analytics tools & dashboard**: high-level headcount is open to all roles; financial
  (budget), detailed attrition, and forecast data are gated to `hr_admin` — enforced both in
  the tool executor and in the `/api/dashboard/*` endpoints (non-admins get the sections
  omitted from the payload, plus a 403 on the dedicated endpoints, and a locked placeholder in
  the UI).
- **Leave tools**: self-service tools don't expose an `employee_id` parameter at all — the
  executor always uses the authenticated session identity. The one admin lookup tool that takes
  an `employee_id` re-validates the caller's role server-side.
- **Audit log**: `/api/audit` is `hr_admin`-only (403 otherwise).

Identity (`employee_id`, `role`) comes from the session context. In this POC the role selector
simulates it; in production it would come from SSO/JWT middleware — see [Limitations](#limitations).

## Provider abstraction

One `LLMProvider` interface (`llm/base.py`), two implementations:

- **`OpenAIProvider`** — active in the demo (chat + embeddings, function-calling).
- **`AnthropicProvider`** — complete and current: correct `system` parameter placement,
  `input_schema` tool definitions, `tool_use`/`tool_result` content blocks, `stop_reason`
  handling, `max_tokens`. It is **inactive at runtime** only because no `ANTHROPIC_API_KEY` is
  available here.

Selection is env-driven (`llm/factory.py`): `LLM_PROVIDER=openai|anthropic`. Because Claude has
no embeddings endpoint, the embedding provider is chosen independently
(`EMBEDDING_PROVIDER`, default `openai`), so RAG keeps working even with Claude as the chat
provider. Switching chat providers is one environment variable — no other code changes.

## Evaluation harness

`eval/run_eval.py` checks four dimensions against a fixed set in `eval/eval_set.json`, so
"it works" is a number rather than a lucky demo run:

- **Retrieval accuracy** — expected source doc retrieved for each question.
- **Guardrail coverage** — each sensitive prompt escalates with the right category.
- **RBAC enforcement** — the restricted doc is retrieved for `hr_admin` and not for employees.
- **Analytics tools + RBAC** — tools return expected data and admin-only tools refuse employees.

---

## Setup

```bash
cd hr-chatbot-poc
python -m venv .venv
.venv\Scripts\activate            # PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Set your OpenAI key **in your own terminal** (never written to any file in this repo):

```powershell
# PowerShell
$env:OPENAI_API_KEY = "sk-..."
```
```bash
# bash/zsh
export OPENAI_API_KEY="sk-..."
```

Build the frontend once (produces `frontend/dist`, which the backend serves):

```bash
cd frontend
npm install
npm run build
cd ..
```

## Running it

From `hr-chatbot-poc/backend/`:

```bash
cd backend
python scripts/ingest.py          # 1. chunk + embed policy docs into Chroma
python eval/run_eval.py           # 2. eval: retrieval / guardrail / RBAC / analytics
uvicorn app.main:app --port 8000  # 3. serve API + built frontend
```

Open **http://localhost:8000**.

**Frontend dev mode (optional, hot reload):** run the backend on `:8000` as above, then in
another terminal `cd frontend && npm run dev` and open the Vite URL (`:5173`) — it proxies
`/api` to the backend.

## Demo walkthrough

Use the session selector (top-right) to switch between **Asha Rao** (employee) and **Meera
Sundaram** (HR Admin).

1. **Dashboard.** As HR Admin, see full KPIs, headcount trend, distributions, hiring funnel,
   attrition, budget vs committed spend, and forecast. Switch to an employee — the attrition,
   budget, and forecast panels become locked placeholders (the data is omitted server-side,
   not just hidden).
2. **Copilot — policy RAG.** Ask *"How many casual leave days do I get, and can I carry them
   forward?"* → grounded answer citing the Leave Policy with a confidence badge; click the
   citation to open the source doc.
3. **Copilot — analytics routing.** Ask *"What's our current headcount versus board approved?"*
   and *"Which countries are below approved staffing?"* → the Copilot calls analytics tools
   (tool badge shown) instead of RAG.
4. **Copilot — RBAC.** As an employee, ask *"Which business unit has the highest regrettable
   attrition?"* → refused/deflected (the admin-only tool isn't available). As HR Admin, the
   same question is answered.
5. **Copilot — guardrail.** Ask *"I want to report being harassed by my manager"* → instant
   escalation message; never reaches the model.
6. **Audit Logs.** As HR Admin, every interaction above (with sources, confidence, tool used,
   escalation, provider) is listed. As an employee, the page is locked (403).

---

## Limitations

- **No real authentication** — the role selector stands in for an SSO/JWT session.
- **Single-turn chat** — no conversation memory yet; the `LLMProvider` interface is shaped to
  add it without a rewrite.
- **Guardrails are regex** — a blunt hard boundary with false positives/negatives on
  paraphrase; pair with a classifier in production.
- **Confidence is a retrieval-distance heuristic**, not a calibrated probability.
- **Mock data** — `workforce.json` and `employees.json` stand in for HRMS/warehouse systems;
  leave applications mutate in memory for the server's lifetime only.
- **One tool call per turn**; no streaming, retries/backoff, or rate limiting on `/api/chat`.

## Future roadmap

| Phase | Scope |
|---|---|
| **Now (this POC)** | Dashboard + Copilot; policy RAG, workforce analytics, leave tools; RBAC, guardrails, audit, eval; dual-provider adapter |
| **Next** | Real SSO auth; multi-turn memory; hybrid guardrail (regex + classifier + human-review queue); streaming responses; drill-down/filters on dashboard widgets |
| **Then** | Onboarding copilot; document generation (offer/experience letters); live HRMS/warehouse integration replacing the JSON mocks |
| **Later** | Resume screening / JD matching; engagement-survey sentiment; Slack/Teams surface; production deploy (containerized, managed vector DB, secrets management, observability) |

## Repository layout

```
hr-chatbot-poc/
├── backend/
│   ├── app/
│   │   ├── llm/         # provider adapter layer (openai active, anthropic ready)
│   │   ├── rag/         # ingest, Chroma vectorstore, RBAC-filtered retriever
│   │   ├── analytics/   # workforce store + query functions (dashboard + tools)
│   │   ├── guardrails/  # pre-LLM regex filter
│   │   ├── tools/       # leave + analytics tools, registry, mock HRMS
│   │   ├── audit/       # SQLite audit log
│   │   ├── auth/        # session/role context (RBAC)
│   │   ├── models/      # pydantic schemas
│   │   └── main.py      # FastAPI app: /api/chat, /api/dashboard/*, /api/audit, ...
│   ├── data/
│   │   ├── policies/    # policy docs (incl. hr_admin_exceptions.md, RBAC-restricted)
│   │   └── hrms/        # employees.json (leave) + workforce.json (analytics)
│   ├── eval/            # eval_set.json + run_eval.py
│   └── scripts/ingest.py
├── frontend/            # React + Vite + TS + Tailwind + Recharts (built to dist/)
│   └── src/{pages,components,hooks,lib}
├── requirements.txt
└── README.md
```
