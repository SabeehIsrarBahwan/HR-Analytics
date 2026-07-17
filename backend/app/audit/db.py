"""SQLite audit trail — every interaction (question, answer, sources,
confidence, escalation flag, tool used) is logged here for the eval harness
and for the audit-log viewer in the frontend."""
import json
import os
import sqlite3
from contextlib import contextmanager
from dataclasses import dataclass, field

def _default_db_path() -> str:
    # On read-only serverless filesystems (e.g. Vercel) only /tmp is writable.
    # The audit trail is ephemeral there, which is acceptable for a demo.
    if os.environ.get("VERCEL") or os.environ.get("AWS_LAMBDA_FUNCTION_NAME"):
        return "/tmp/audit.db"
    return os.path.join(os.path.dirname(__file__), "..", "..", "audit.db")


DB_PATH = os.environ.get("AUDIT_DB_PATH", _default_db_path())

SCHEMA = """
CREATE TABLE IF NOT EXISTS interactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL,
    employee_id TEXT NOT NULL,
    role TEXT NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    sources TEXT NOT NULL,       -- JSON list
    confidence TEXT,
    escalated INTEGER NOT NULL DEFAULT 0,
    guardrail_category TEXT,
    tool_used TEXT,
    provider TEXT NOT NULL
);
"""

# Governance/report-access trail: who viewed which report, at what scope and
# filters. This is the "who accessed which reports and filters" audit the
# platform surfaces to HR/Executive governance roles.
REPORT_ACCESS_SCHEMA = """
CREATE TABLE IF NOT EXISTS report_access (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL,
    employee_id TEXT NOT NULL,
    role TEXT NOT NULL,
    report TEXT NOT NULL,
    scope TEXT,                  -- e.g. business-unit scope applied server-side
    filters TEXT NOT NULL,       -- JSON of applied filters
    sensitive INTEGER NOT NULL DEFAULT 0
);
"""


@dataclass
class ReportAccessEntry:
    employee_id: str
    role: str
    report: str
    scope: str | None = None
    filters: dict | None = None
    sensitive: bool = False


@dataclass
class AuditEntry:
    employee_id: str
    role: str
    question: str
    answer: str
    provider: str
    sources: list[str] = field(default_factory=list)
    confidence: str | None = None
    escalated: bool = False
    guardrail_category: str | None = None
    tool_used: str | None = None


@contextmanager
def _connect():
    conn = sqlite3.connect(os.path.abspath(DB_PATH))
    # Idempotent schema creation on every connection keeps reads/writes working
    # even on ephemeral serverless storage where the DB may not exist yet.
    conn.execute(SCHEMA)
    conn.execute(REPORT_ACCESS_SCHEMA)
    try:
        yield conn
    finally:
        conn.close()


def init_db():
    try:
        with _connect() as conn:
            conn.commit()
    except Exception:
        # A read-only filesystem shouldn't stop the app from serving analytics.
        pass


def log_report_access(entry: ReportAccessEntry) -> int:
    try:
        with _connect() as conn:
            cursor = conn.execute(
                """
                INSERT INTO report_access (timestamp, employee_id, role, report, scope, filters, sensitive)
                VALUES (datetime('now'), ?, ?, ?, ?, ?, ?)
                """,
                (
                    entry.employee_id,
                    entry.role,
                    entry.report,
                    entry.scope,
                    json.dumps(entry.filters or {}),
                    int(entry.sensitive),
                ),
            )
            conn.commit()
            return cursor.lastrowid
    except Exception:
        return -1  # audit logging is best-effort; never break the response


def list_report_access(limit: int = 200) -> list[dict]:
    try:
        with _connect() as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute(
                "SELECT * FROM report_access ORDER BY id DESC LIMIT ?", (limit,)
            ).fetchall()
            out = []
            for row in rows:
                d = dict(row)
                d["filters"] = json.loads(d["filters"])
                d["sensitive"] = bool(d["sensitive"])
                out.append(d)
            return out
    except Exception:
        return []


def log_interaction(entry: AuditEntry) -> int:
    try:
        with _connect() as conn:
            cursor = conn.execute(
                """
                INSERT INTO interactions
                    (timestamp, employee_id, role, question, answer, sources,
                     confidence, escalated, guardrail_category, tool_used, provider)
                VALUES (datetime('now'), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    entry.employee_id,
                    entry.role,
                    entry.question,
                    entry.answer,
                    json.dumps(entry.sources),
                    entry.confidence,
                    int(entry.escalated),
                    entry.guardrail_category,
                    entry.tool_used,
                    entry.provider,
                ),
            )
            conn.commit()
            return cursor.lastrowid
    except Exception:
        return -1  # best-effort


def list_interactions(limit: int = 200) -> list[dict]:
    try:
        with _connect() as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute(
                "SELECT * FROM interactions ORDER BY id DESC LIMIT ?", (limit,)
            ).fetchall()
            results = []
            for row in rows:
                d = dict(row)
                d["sources"] = json.loads(d["sources"])
                d["escalated"] = bool(d["escalated"])
                results.append(d)
            return results
    except Exception:
        return []
