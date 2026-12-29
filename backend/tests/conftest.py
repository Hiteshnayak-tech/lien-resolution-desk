from __future__ import annotations

import io
import sqlite3
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from app.main import create_app


@pytest.fixture
def app(tmp_path: Path):
    return create_app(tmp_path / "test.db", tmp_path / "uploads", seed=True, serve_frontend=False)


@pytest.fixture
def client(app):
    with TestClient(app) as c:
        yield c


@pytest.fixture
def headers(client):
    cache: dict[str, dict[str, str]] = {}

    def make(user_id: str) -> dict[str, str]:
        if user_id not in cache:
            r = client.post("/api/auth/demo-login", json={"user_id": user_id})
            assert r.status_code == 200, r.text
            token = r.json()["token"]
            cache[user_id] = {"Authorization": f"Bearer {token}"}
        return cache[user_id]

    return make


def make_pdf_bytes(lines: list[str]) -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    y = 800
    c.setFont("Helvetica", 10)
    for line in lines:
        c.drawString(50, y, line)
        y -= 18
    c.save()
    return buf.getvalue()


def db_connect(app) -> sqlite3.Connection:
    conn = sqlite3.connect(str(app.state.db_path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn
