"""Vercel Python serverless entrypoint.

Exposes the FastAPI ASGI app as `app` for Vercel's Python runtime. The backend
package lives in ../backend, so we add it to the import path. This slim
deployment installs only the lightweight dependencies (see api/requirements.txt)
— the analytics platform runs fully; the AI assistant is disabled unless a model
provider key is configured (it then requires the full backend dependencies).
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from app.main import app  # noqa: E402  (ASGI app picked up by Vercel)
