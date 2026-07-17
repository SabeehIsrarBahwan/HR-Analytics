# Helixa — HR Workforce Intelligence Platform (POC)

A local, runnable proof-of-concept for an **enterprise HR Workforce Intelligence Platform**:
a governed single source of truth for workforce data with a rich, interactive React dashboard
that is built to **replace legacy Power BI reports** — drill-down, cross-filter, explainable
metrics, trend/variance, a Workforce Health score, and rule-based recommendations.

It is analytics-first. A natural-language **AI Assistant is included but deliberately
secondary** — presented as a future-ready capability that sits *on top of* the same governed
data and security, not as the product itself. The dashboard is always the landing page.

> **On providers.** The AI preview runs on OpenAI (API availability). The codebase is
> provider-agnostic and ships a complete, current-conventions **Anthropic/Claude adapter** that
> is production-ready but inactive without an `ANTHROPIC_API_KEY` — switching is a one-line
> env-var change. See [Future Capabilities](#future-capabilities--the-ai-roadmap). This project
> was built with Claude Code; the adapter and design are the intended signal of Claude-ecosystem
> familiarity.

---

## Positioning

| | This platform |
|---|---|
| **Primary purpose** | Governed workforce analytics — replace static BI dashboards with an interactive React experience |
| **Landing page** | The Workforce Intelligence dashboard |
| **AI** | A labelled, secondary "future-ready" capability built on the governed platform — not the headline |
| **Governance** | RBAC, data scope, and audit enforced **server-side**; the UI only reflects what the server permits |

## The interactive dashboard (beyond Power BI)

- **Drill-down**: KPI → Country → Business Unit → Team, via a breadcrumb and clickable charts.
- **Cross-filter**: a selection re-scopes every card and chart in one round-trip.
- **Rich hover tooltips**: current vs approved, gap, attrition, open roles — in context.
- **"Explain this metric"** side panel: definition, formula, live inputs, contributing factors,
  and period comparison — computed on the same scoped/filtered data the charts show.
- **Executive summary cards** with period-over-period trend arrows (up/down vs previous period).
- **Timeline / period selector** to compare historical periods across metrics.
- **Rule-based recommendations** (not AI-generated) derived deterministically from the metrics.
- **Workforce Health score** (0–100) blending hiring attainment, attrition control, vacancy
  coverage, and budget discipline — with its component breakdown and an explain view.
- Responsive enterprise layout, light/dark theme, restrained animation.

## Governance & RBAC

Role-specific dashboards, enforced in the backend (`app/auth/governance.py`), not the UI:

| Persona | Scope | Sees | Doesn't see |
|---|---|---|---|
| **Executive** | Whole org | All metrics, financials, attrition, forecast, full drill-down, report audit | — |
| **HR** | Whole org | Same as Executive + interaction audit (as `hr`/`hr_admin`) | — |
| **Manager** | **Own business unit only** | Their BU's headcount, attrition, pipeline, health, recommendations | Company financials, forecast, other BUs, report audit |
| **Employee** | Whole org, minimal | High-level, non-sensitive headcount only | Attrition, financials, health, recommendations |

Key properties:
- A manager's business-unit scope is resolved **server-side from the HR record** — a request
  for another BU is ignored, not honored.
- Sensitive sections (financials, attrition, forecast) and sensitive KPI values are **omitted
  from the payload** for roles that lack permission — not merely hidden client-side.
- Every dashboard/report/metric-explain access is written to a **report-access audit**
  (who, role, report, scope, filters, sensitive flag), viewable by Executive/HR.

## Architecture

```
                    React (Vite + TS + Tailwind + shadcn-style UI + Recharts)
   Dashboard (landing) · Governance & Audit · Future Capabilities · Architecture
                       · [future-ready] AI Assistant · HR Policies
                                     │  /api/* (fetch)
                                     ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                        FastAPI — governed API layer                         │
│  /api/dashboard/config   role-specific layout + filter options + scope       │
│  /api/dashboard/summary  scoped + cross-filtered metrics, sensitive gated    │
│  /api/metric/explain     per-metric calculation + factors (permission-gated) │
│  /api/report-access      governance audit (who saw which report + filters)   │
│  /api/chat, /api/audit, /api/policies   (secondary AI assistant + RAG)       │
│                                                                             │
│  auth/governance (RBAC + scope) · analytics/queries (one fact table) ·      │
│  guardrails · tools+registry (server-side authz) · audit (SQLite) ·         │
│  llm adapter (OpenAI active ● / Anthropic ready ○) · rag (RBAC retrieval)   │
└───────────────────────────────────────────────────────────────────────────┘
                                     │  governed queries
                                     ▼
        workforce.json  →  a single governed FACT TABLE (`teams`)
   (production: the same API contract served from a governed Snowflake model)
```

### One governed fact table

All analytics derive from a single `teams` fact table (country → business unit → team, with
headcount / approved / exits / open roles / budget). Every breakdown, cross-filter, drill-down,
and the LLM's answers are computed from this one source, so a number on a chart and a number the
assistant quotes can never disagree. `analytics/queries.py` is pure and deterministic; RBAC and
scope are applied at the endpoint boundary by passing an already-scoped row set into it.

## Production architecture (Snowflake)

The in-app **Architecture** page shows the path to production; the POC's mock JSON is a stand-in
for the governed enterprise data platform:

```
ADP · Greenhouse · Workday/HRIS  ──ingest/ELT──▶  Snowflake (governed single source of truth)
   marts · row/column security · masking · single metric definitions
                          │ governed queries
                          ▼
                  FastAPI governed APIs  ──▶  React dashboards
                          │
                          └──▶  future AI services query the SAME governed APIs,
                                not raw tables — no new data silo, consistent security
```

Because AI consumes the governed API rather than raw tables, there is exactly one definition of
what each role can see and how each metric is computed. Turning on an AI feature never widens
data access.

## Future Capabilities — the AI roadmap

AI is framed as the roadmap, not the product. The in-app **Future Capabilities** page details:

- **Natural-language analytics over governed data** *(prototype: the AI Assistant preview)* —
  answers computed via server-side analytics tools, never raw tables.
- **AI-generated executive summaries** *(roadmap)* — auto-drafting the narrative that is
  rule-based today, always citing the underlying figures.
- **Forecasting & scenario planning** *(roadmap)* — "what if we accelerate hiring by 20%?".
- **HR policy assistant (RAG)** *(prototype)* — grounded, cited answers with RBAC-filtered
  retrieval and a confidence signal.
- **Workflow automation** *(roadmap)* — leave / approvals / onboarding with server-side authz.
- **Guardrails, RBAC, audit, provider abstraction** *(built today)* — the trust foundation AI
  lights up on top of.

### Provider abstraction

Every AI capability sits behind one `LLMProvider` interface. `OpenAIProvider` is active;
`AnthropicProvider` is complete (correct Messages API `system` param, `input_schema` tools,
`tool_use`/`tool_result` blocks, `stop_reason`) and inactive until a key is supplied. Switch with
`LLM_PROVIDER=anthropic` — no feature code changes; governance, guardrails, and audit apply
identically regardless of provider.

## Secondary: the AI Assistant (preview)

Preserved from the earlier build and still fully functional, now demoted to a "future-ready"
nav group:
- **Policy FAQ (RAG)** grounded in cited docs with a confidence signal and RBAC-filtered retrieval.
- **Workforce analytics Q&A** and **leave self-service** via LLM tool-calling with server-side
  authorization; the model auto-routes between RAG, analytics, and leave tools.
- Pre-LLM **guardrails** (harassment, third-party salary, legal, immigration, self-harm) route
  to escalation; every interaction is audited.

## Tech stack

Python + FastAPI · a governed JSON fact table (Snowflake in production) · OpenAI (chat +
embeddings; Anthropic adapter ready) · Chroma (RAG vector store) · SQLite (audit + report-access)
· React + Vite + TypeScript + Tailwind + shadcn-style UI + Lucide + Recharts (no-nonsense build).

## Setup

```bash
cd hr-chatbot-poc
python -m venv .venv
.venv\Scripts\activate            # PowerShell: .venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt   # full set (incl. the AI assistant)

cd frontend && npm install && npm run build && cd ..   # builds frontend/dist
```

> The root `requirements.txt` is a **slim** set (analytics platform only) used by
> serverless deploys. For local development install `backend/requirements.txt` as above.

Set your OpenAI key **in your own terminal** (never written to any file here). Required only for
the secondary AI Assistant + RAG ingestion — the entire analytics dashboard runs without it:

```powershell
$env:OPENAI_API_KEY = "sk-..."     # PowerShell
```
```bash
export OPENAI_API_KEY="sk-..."     # bash/zsh
```

## Running it

From `hr-chatbot-poc/backend/`:

```bash
cd backend
python scripts/ingest.py            # (optional, for the AI policy assistant) embed policy docs
python eval/run_eval.py             # eval: retrieval / guardrail / RBAC / analytics tools
uvicorn app.main:app --port 8000    # serves API + built dashboard
```

Open **http://localhost:8000** — it lands on the dashboard. Frontend dev mode with hot reload:
`cd frontend && npm run dev` (proxies `/api` to `:8000`).

## Deploy to Vercel

The repo is Vercel-ready. Vercel builds the React frontend as static assets and runs the FastAPI
backend as a Python serverless function (`api/index.py`), wired together by `vercel.json`:

- `/api/*` → the FastAPI function; everything else → the static dashboard (SPA fallback).
- The function installs the **slim** dependencies, so the **analytics platform (dashboards,
  governance, audit) runs fully**. The **AI Assistant is intentionally disabled** on this
  serverless target — Chroma needs a persistent disk and its deps exceed the function size
  limit, so `/api/chat` returns a graceful "not enabled in this deployment" message. The audit
  trail writes to `/tmp` (ephemeral) there.

**Steps:**
1. Push this repo to GitHub (done — see below).
2. In Vercel: **New Project → Import** the GitHub repo. No settings needed — `vercel.json` is
   detected automatically. Click **Deploy**.
3. (Optional) To run the AI Assistant live, host the backend on a platform with a writable disk
   (Render, Railway, Fly.io, a container, etc.) using `backend/requirements.txt`, set
   `OPENAI_API_KEY`, run `python scripts/ingest.py` once, and point the frontend at it. On
   Vercel it stays a governed-analytics deployment by design.

To enable/disable the AI preview in the UI regardless of backend, use the `helixa-ai-preview`
localStorage flag (`on`/`off`).

## Demo walkthrough

Switch personas with the selector (top-right).

1. **Executive (landing).** Full dashboard: exec summary cards with trend arrows, Workforce
   Health gauge, rule-based recommendations, period comparison, and all charts.
2. **Drill-down & cross-filter.** Click a bar in "Headcount by Country" (e.g. United States) →
   the breadcrumb advances and every card/chart re-scopes. Drill again into a Business Unit, then
   a Team. Use the filter dropdowns or breadcrumb to move around.
3. **Explain a metric.** Click any KPI card (or the Health info icon) → the side panel shows the
   definition, formula, live inputs, contributing factors, and the period comparison.
4. **Manager governance.** Switch to *Daniel Okoye (Manager)* → the dashboard is scoped to
   Clinical Development only, financials/forecast disappear, and the filter options are limited to
   that BU. Trying another BU has no effect (server-enforced).
5. **Employee.** Switch to an employee → only high-level, non-sensitive headcount; no health,
   attrition, financials, or recommendations.
6. **Governance & Audit.** As Executive/HR, open *Governance & Audit* → the **Report Access** tab
   shows who viewed which report, at what scope and with which filters (populated by your
   browsing). Managers/employees are blocked (403).
7. **Future Capabilities & Architecture** pages present the AI roadmap and the Snowflake
   production path.
8. **AI Assistant (preview)** under "Future-ready": policy RAG with citations, analytics Q&A, and
   guardrail escalation.

## Limitations

- **No real authentication** — the persona selector stands in for SSO/JWT; scope/permissions are
  derived server-side from it.
- **Mock data** — `workforce.json` (a governed fact table) and `employees.json` stand in for
  Snowflake / HRIS. Period comparison snapshots are org-level.
- **Confidence & health** are transparent heuristics, not calibrated statistics (by design —
  every formula is shown in the explain panel).
- **Guardrails are regex**, a blunt hard boundary; single tool call per AI turn; no streaming.

## Repository layout

```
backend/app/
  auth/        session (roles) + governance (RBAC, scope, permissions)
  analytics/   store + queries over the governed `teams` fact table
  tools/       leave + analytics LLM tools, registry, mock HRMS
  rag/         ingest, Chroma vectorstore, RBAC-filtered retriever
  guardrails/  pre-LLM regex filter
  audit/       SQLite interaction audit + report-access audit
  llm/         provider adapter (OpenAI active, Anthropic ready), factory
  main.py      dashboard/config/summary, metric/explain, report-access, chat, ...
backend/data/hrms/  workforce.json (fact table) + employees.json (+ personas)
frontend/src/
  pages/       DashboardPage, GovernancePage, FutureCapabilitiesPage,
               ArchitecturePage, CopilotPage, PoliciesPage
  components/  dashboard/* (cards, filter bar, health gauge, explain panel,
               recommendations, period comparison), charts/*, layout/*, ui/*
```
