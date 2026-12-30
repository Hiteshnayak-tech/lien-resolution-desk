#!/usr/bin/env python3
"""One-command launcher for Lien Resolution Desk.

Builds the frontend when needed, creates the backend virtual environment on first run,
and serves the API plus the built web app from a single process.

    python start.py                 # build if needed, serve on http://127.0.0.1:8000
    python start.py --build         # force a fresh frontend build
    python start.py --reset-demo    # wipe backend/data and reseed the synthetic demo
    python start.py --host 0.0.0.0 --port 8080

Environment:
    PORT, HOST                override the defaults above
    DATABASE_PATH, UPLOAD_DIR optional storage overrides (see backend/app/main.py)
    LLM_API_KEY, LLM_BASE_URL, LLM_MODEL
                              optional OpenAI-compatible endpoint for document reading;
                              without it the built-in deterministic reader is used
"""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BACKEND = ROOT / "backend"
FRONTEND = ROOT / "frontend"
DATA = BACKEND / "data"
IS_WINDOWS = os.name == "nt"


def log(message: str) -> None:
    print(f"[lien-resolution-desk] {message}", flush=True)


def venv_python() -> Path:
    return BACKEND / (".venv/Scripts/python.exe" if IS_WINDOWS else ".venv/bin/python")


def ensure_backend(venv_dir: Path) -> Path:
    py = venv_python()
    if not py.exists():
        log("Creating backend virtual environment (first run only)…")
        subprocess.run([sys.executable, "-m", "venv", str(venv_dir)], check=True)
        log("Installing backend dependencies…")
        subprocess.run([str(py), "-m", "pip", "install", "--disable-pip-version-check", "-q", "-r", str(BACKEND / "requirements.txt")], check=True)
    return py


def ensure_frontend(force: bool) -> None:
    dist_index = FRONTEND / "dist" / "index.html"
    if dist_index.exists() and not force:
        log("Frontend build found in frontend/dist.")
        return
    npm = shutil.which("npm") or shutil.which("npm.cmd")
    if not npm:
        raise SystemExit("npm was not found on PATH. Install Node.js 20+ and run again, or build frontend/dist separately.")
    if not (FRONTEND / "node_modules").exists():
        log("Installing frontend dependencies (first run only)…")
        subprocess.run([npm, "install", "--no-audit", "--no-fund"], cwd=FRONTEND, check=True)
    log("Building the frontend…")
    subprocess.run([npm, "run", "build"], cwd=FRONTEND, check=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Lien Resolution Desk (API + built web app).")
    parser.add_argument("--host", default=os.environ.get("HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8000")))
    parser.add_argument("--build", action="store_true", help="force a fresh frontend production build")
    parser.add_argument("--reset-demo", action="store_true", help="delete backend/data (database and uploads) and reseed the synthetic demo")
    args = parser.parse_args()

    py = ensure_backend(BACKEND / ".venv")
    if args.reset_demo and DATA.exists():
        log("Resetting demo data (backend/data)…")
        shutil.rmtree(DATA)
    ensure_frontend(args.build)

    if not (FRONTEND / "dist" / "index.html").exists():
        raise SystemExit("frontend/dist is missing. Run `python start.py --build` once the build problem is fixed.")

    log(f"Starting Lien Resolution Desk at http://{'127.0.0.1' if args.host in ('0.0.0.0', '::') else args.host}:{args.port}")
    log("Demo sign-in: open the URL, pick a persona. Press Ctrl+C to stop.")
    cmd = [str(py), "-m", "uvicorn", "app.main:app", "--host", args.host, "--port", str(args.port)]
    try:
        return subprocess.call(cmd, cwd=BACKEND)
    except KeyboardInterrupt:
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
