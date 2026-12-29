from __future__ import annotations

import hashlib
import json
import sqlite3
from pathlib import Path
from typing import Any

from .utils import iso, jdump, now_utc

DEFAULT_POLICY = {
    "response_days": 20,
    "decision_after_response_days": 10,
    "decision_no_response_days": 30,
    "max_hold_days": 60,
}

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    initials TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('holder','analyst','approver','police')),
    title TEXT NOT NULL,
    organisation TEXT NOT NULL,
    email TEXT NOT NULL,
    account_id TEXT,
    display_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS deadline_policy (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    response_days INTEGER NOT NULL,
    decision_after_response_days INTEGER NOT NULL,
    decision_no_response_days INTEGER NOT NULL,
    max_hold_days INTEGER NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT
);

CREATE TABLE IF NOT EXISTS cases (
    id TEXT PRIMARY KEY,
    case_number TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    crime_type TEXT NOT NULL DEFAULT 'Cyber fraud',
    incident_at TEXT NOT NULL,
    bank_name TEXT NOT NULL,
    police_unit TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'under_review' CHECK (status IN ('open','under_review','escalated','resolved')),
    traced_amount_paise INTEGER NOT NULL CHECK (traced_amount_paise >= 0),
    reported_amount_paise INTEGER NOT NULL CHECK (reported_amount_paise >= 0),
    hold_started_at TEXT,
    holder_responded_at TEXT,
    legal_hold_until TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    entity_type TEXT NOT NULL CHECK (entity_type IN ('victim','beneficiary','intermediary','external','cash')),
    bank_name TEXT NOT NULL DEFAULT '',
    account_number TEXT NOT NULL DEFAULT '',
    ifsc TEXT NOT NULL DEFAULT '',
    holder_user_id TEXT REFERENCES users(id),
    is_hold_target INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    from_account_id TEXT NOT NULL,
    to_account_id TEXT NOT NULL,
    amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
    occurred_at TEXT NOT NULL,
    is_fraud_entry INTEGER NOT NULL DEFAULT 0,
    channel TEXT NOT NULL DEFAULT 'transfer',
    reference TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS holds (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    account_id TEXT NOT NULL UNIQUE REFERENCES accounts(id),
    traced_amount_paise INTEGER NOT NULL,
    amount_held_paise INTEGER NOT NULL CHECK (amount_held_paise >= 0),
    amount_released_paise INTEGER NOT NULL DEFAULT 0 CHECK (amount_released_paise >= 0),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','partially_released','released')),
    reason_code TEXT NOT NULL DEFAULT 'traced_fraud_credit',
    reason_params_json TEXT NOT NULL DEFAULT '{}',
    ordered_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    account_id TEXT,
    uploaded_by TEXT NOT NULL,
    uploader_role TEXT NOT NULL,
    category TEXT NOT NULL,
    original_name TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'uploaded',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS document_summaries (
    document_id TEXT PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
    summary TEXT NOT NULL,
    extracted_json TEXT NOT NULL DEFAULT '{}',
    checks_json TEXT NOT NULL DEFAULT '{}',
    missing_json TEXT NOT NULL DEFAULT '[]',
    flags_json TEXT NOT NULL DEFAULT '[]',
    model TEXT NOT NULL,
    injection_detected INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recommendations (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    account_id TEXT NOT NULL,
    hold_id TEXT NOT NULL REFERENCES holds(id),
    outcome TEXT NOT NULL CHECK (outcome IN ('release','partial_release','continue_hold','escalate')),
    amount_paise INTEGER,
    reason TEXT NOT NULL,
    reason_hi TEXT,
    reason_mr TEXT,
    recommended_by TEXT NOT NULL REFERENCES users(id),
    recommended_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','withdrawn')),
    decided_by TEXT REFERENCES users(id),
    decided_at TEXT,
    decision_note TEXT
);

CREATE TABLE IF NOT EXISTS outcomes (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    account_id TEXT,
    hold_id TEXT,
    outcome TEXT NOT NULL CHECK (outcome IN ('release','partial_release','continue_hold','escalate')),
    amount_paise INTEGER,
    reason TEXT NOT NULL,
    reason_hi TEXT,
    reason_mr TEXT,
    source TEXT NOT NULL CHECK (source IN ('bank_decision','police_direction')),
    recommendation_id TEXT,
    decided_by TEXT,
    decided_by_name TEXT NOT NULL,
    decided_by_role TEXT NOT NULL,
    decided_at TEXT NOT NULL,
    holder_visible INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS case_events (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    actor_id TEXT,
    actor_name TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    event_type TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    metadata_json TEXT NOT NULL DEFAULT '{}',
    is_holder_visible INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    case_id TEXT,
    actor_id TEXT,
    actor_name TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    prev_hash TEXT NOT NULL,
    entry_hash TEXT NOT NULL
);

CREATE TRIGGER IF NOT EXISTS audit_logs_no_update
BEFORE UPDATE ON audit_logs
BEGIN
    SELECT RAISE(ABORT, 'audit_logs is append-only');
END;

CREATE TRIGGER IF NOT EXISTS audit_logs_no_delete
BEFORE DELETE ON audit_logs
BEGIN
    SELECT RAISE(ABORT, 'audit_logs is append-only');
END;

CREATE TABLE IF NOT EXISTS reminders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    due_at TEXT,
    meta_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    read_at TEXT,
    UNIQUE (user_id, case_id, kind)
);

CREATE INDEX IF NOT EXISTS idx_accounts_case ON accounts(case_id);
CREATE INDEX IF NOT EXISTS idx_transactions_case ON transactions(case_id);
CREATE INDEX IF NOT EXISTS idx_holds_case ON holds(case_id);
CREATE INDEX IF NOT EXISTS idx_documents_case ON documents(case_id);
CREATE INDEX IF NOT EXISTS idx_recommendations_case ON recommendations(case_id);
CREATE INDEX IF NOT EXISTS idx_outcomes_case ON outcomes(case_id);
CREATE INDEX IF NOT EXISTS idx_events_case ON case_events(case_id);
CREATE INDEX IF NOT EXISTS idx_audit_case ON audit_logs(case_id);
CREATE INDEX IF NOT EXISTS idx_reminders_user ON reminders(user_id);
"""


def connect(db_path: str | Path) -> sqlite3.Connection:
    # One connection per request; check_same_thread=False lets FastAPI run an
    # async upload endpoint and its sync dependency on different threads.
    conn = sqlite3.connect(str(db_path), timeout=15, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA busy_timeout = 5000")
    return conn


def init_db(conn: sqlite3.Connection) -> None:
    conn.executescript(SCHEMA)
    if not conn.execute("SELECT 1 FROM deadline_policy WHERE id = 1").fetchone():
        conn.execute(
            """INSERT INTO deadline_policy
               (id, response_days, decision_after_response_days, decision_no_response_days, max_hold_days, updated_at, updated_by)
               VALUES (1, ?, ?, ?, ?, ?, NULL)""",
            (
                DEFAULT_POLICY["response_days"],
                DEFAULT_POLICY["decision_after_response_days"],
                DEFAULT_POLICY["decision_no_response_days"],
                DEFAULT_POLICY["max_hold_days"],
                iso(now_utc()),
            ),
        )
    conn.commit()


def get_policy(conn: sqlite3.Connection) -> dict[str, int]:
    row = conn.execute("SELECT * FROM deadline_policy WHERE id = 1").fetchone()
    return {k: int(row[k]) for k in DEFAULT_POLICY}


def append_audit(
    conn: sqlite3.Connection,
    *,
    case_id: str | None,
    actor: dict[str, Any] | None,
    action: str,
    entity_type: str,
    entity_id: str,
    metadata: dict[str, Any] | None = None,
    at: str | None = None,
) -> int:
    """Append a hash-chained audit entry. Never updates or deletes."""
    created_at = at or iso(now_utc())
    last = conn.execute("SELECT entry_hash FROM audit_logs ORDER BY id DESC LIMIT 1").fetchone()
    prev_hash = last["entry_hash"] if last else "GENESIS"
    actor_id = actor["id"] if actor else None
    actor_name = actor["name"] if actor else "System"
    actor_role = actor["role"] if actor else "system"
    metadata_json = jdump(metadata or {})
    canonical = "|".join(
        [
            prev_hash,
            created_at,
            case_id or "",
            actor_id or "",
            actor_name,
            actor_role,
            action,
            entity_type,
            entity_id,
            metadata_json,
        ]
    )
    entry_hash = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
    cur = conn.execute(
        """INSERT INTO audit_logs
           (case_id, actor_id, actor_name, actor_role, action, entity_type, entity_id, metadata_json, created_at, prev_hash, entry_hash)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            case_id,
            actor_id,
            actor_name,
            actor_role,
            action,
            entity_type,
            entity_id,
            metadata_json,
            created_at,
            prev_hash,
            entry_hash,
        ),
    )
    return int(cur.lastrowid)


def verify_audit_chain(conn: sqlite3.Connection) -> bool:
    rows = conn.execute("SELECT * FROM audit_logs ORDER BY id ASC").fetchall()
    prev = "GENESIS"
    for row in rows:
        canonical = "|".join(
            [
                prev,
                row["created_at"],
                row["case_id"] or "",
                row["actor_id"] or "",
                row["actor_name"],
                row["actor_role"],
                row["action"],
                row["entity_type"],
                row["entity_id"],
                row["metadata_json"],
            ]
        )
        if row["prev_hash"] != prev or hashlib.sha256(canonical.encode("utf-8")).hexdigest() != row["entry_hash"]:
            return False
        prev = row["entry_hash"]
    return True
