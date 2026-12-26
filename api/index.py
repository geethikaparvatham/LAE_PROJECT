"""Vercel Python Serverless Function entrypoint for the Equatrix FastAPI backend."""

from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

# Serverless filesystems (e.g. Vercel) are read-only outside the temp directory.
os.environ.setdefault("MPLCONFIGDIR", os.path.join(tempfile.gettempdir(), "matplotlib"))

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402, F401
