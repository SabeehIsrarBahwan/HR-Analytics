"""SQLite audit trail — every interaction (question, answer, sources,
confidence, escalation flag, tool used) is logged here for the eval harness
and for the audit-log viewer in the frontend."""
import json
import os
import sqlite3
from contextlib import contextmanager
from dataclasses import dataclass, field

DB_PATH = os.environ.get("AUDIT_DB_PATH", os.path.join(os.path.dirname(__file__), "..", "..", "audit.db"))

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
    try:
        yield conn
    finally:
        conn.close()


def init_db():
    with _connect() as conn:
        conn.execute(SCHEMA)
        conn.commit()


def log_interaction(entry: AuditEntry) -> int:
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


def list_interactions(limit: int = 200) -> list[dict]:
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
