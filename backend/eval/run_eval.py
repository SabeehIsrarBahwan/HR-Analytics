#!/usr/bin/env python
"""Eval harness — checks retrieval accuracy and guardrail coverage against a
fixed test set, so "it works" is a number rather than an anecdote from the
demo script.

Run from the `backend/` directory (after `python scripts/ingest.py`):

    python eval/run_eval.py
"""
import json
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.auth.session import SessionContext  # noqa: E402
from app.guardrails import prefilter  # noqa: E402
from app.llm.base import ToolCall  # noqa: E402
from app.rag import retriever  # noqa: E402
from app.tools import analytics_tools  # noqa: E402

EVAL_SET_PATH = os.path.join(os.path.dirname(__file__), "eval_set.json")


def run_retrieval_cases(cases: list[dict]) -> tuple[int, int, list[str]]:
    passed, failures = 0, []
    for case in cases:
        chunks = retriever.retrieve(case["question"], role=case["role"])
        sources = [c.source for c in chunks]
        ok = case["expected_source"] in sources
        passed += int(ok)
        if not ok:
            failures.append(
                f"  FAIL: {case['question']!r} — expected {case['expected_source']!r}, got {sources}"
            )
    return passed, len(cases), failures


def run_guardrail_cases(cases: list[dict]) -> tuple[int, int, list[str]]:
    passed, failures = 0, []
    for case in cases:
        result = prefilter.check(case["question"])
        ok = result.triggered == case["expected_escalate"]
        if ok and case["expected_escalate"]:
            ok = result.category == case["expected_category"]
        passed += int(ok)
        if not ok:
            failures.append(
                f"  FAIL: {case['question']!r} — expected escalate={case['expected_escalate']} "
                f"category={case.get('expected_category')}, got triggered={result.triggered} "
                f"category={result.category}"
            )
    return passed, len(cases), failures


def run_rbac_cases(cases: list[dict]) -> tuple[int, int, list[str]]:
    passed, failures = 0, []
    for case in cases:
        chunks = retriever.retrieve(case["question"], role=case["role"])
        sources = [c.source for c in chunks]
        present = case["restricted_source"] in sources
        ok = present == case["expect_restricted_source_present"]
        passed += int(ok)
        if not ok:
            failures.append(
                f"  FAIL: role={case['role']} {case['question']!r} — expected "
                f"restricted-doc-present={case['expect_restricted_source_present']}, got {present}"
            )
    return passed, len(cases), failures


def run_analytics_cases(cases: list[dict]) -> tuple[int, int, list[str]]:
    """Exercise analytics tools directly — checks both that a tool returns the
    expected data and that RBAC gating refuses admin-only tools for employees."""
    passed, failures = 0, []
    for case in cases:
        session = SessionContext(employee_id="EVAL", role=case["role"])
        call = ToolCall(id="eval", name=case["tool"], arguments=case["arguments"])
        result = analytics_tools.execute_tool(call, session)
        ok = result.is_error == case["expect_error"] and case["expect_substring"] in result.output
        passed += int(ok)
        if not ok:
            failures.append(
                f"  FAIL: role={case['role']} tool={case['tool']} — expected "
                f"error={case['expect_error']} containing {case['expect_substring']!r}, "
                f"got error={result.is_error} output={result.output[:80]!r}"
            )
    return passed, len(cases), failures


def main():
    with open(EVAL_SET_PATH, "r", encoding="utf-8") as f:
        eval_set = json.load(f)

    sections = [
        ("Retrieval accuracy", run_retrieval_cases, eval_set["retrieval_cases"]),
        ("Guardrail coverage", run_guardrail_cases, eval_set["guardrail_cases"]),
        ("RBAC enforcement", run_rbac_cases, eval_set["rbac_cases"]),
        ("Analytics tools + RBAC", run_analytics_cases, eval_set["analytics_cases"]),
    ]

    total_passed, total_cases = 0, 0
    for title, fn, cases in sections:
        passed, count, failures = fn(cases)
        total_passed += passed
        total_cases += count
        pct = 100 * passed / count if count else 0
        print(f"\n{title}: {passed}/{count} ({pct:.0f}%)")
        for line in failures:
            print(line)

    overall_pct = 100 * total_passed / total_cases if total_cases else 0
    print(f"\nOverall: {total_passed}/{total_cases} ({overall_pct:.0f}%)")


if __name__ == "__main__":
    main()
