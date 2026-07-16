#!/usr/bin/env python
"""CLI entrypoint: chunk & embed the sample policy docs into Chroma.

Run from the `backend/` directory:

    python scripts/ingest.py
"""
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.rag.ingest import ingest_all  # noqa: E402

if __name__ == "__main__":
    count = ingest_all()
    print(f"Ingested {count} chunks into Chroma.")
