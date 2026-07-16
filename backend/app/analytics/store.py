"""Loader for the structured workforce-planning dataset.

This is the analytics counterpart to tools/hrms.py — a JSON file standing in
for a real workforce-planning system (Workday/SuccessFactors export, a data
warehouse view, etc.). All analytics reads go through here.
"""
import json
import os

WORKFORCE_PATH = os.environ.get(
    "WORKFORCE_PATH",
    os.path.join(os.path.dirname(__file__), "..", "..", "data", "hrms", "workforce.json"),
)

_data: dict | None = None


def load() -> dict:
    global _data
    if _data is None:
        with open(WORKFORCE_PATH, "r", encoding="utf-8") as f:
            _data = json.load(f)
    return _data
