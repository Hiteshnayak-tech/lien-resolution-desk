from __future__ import annotations

import hashlib
import sqlite3
from datetime import datetime
from typing import Any

from .db import get_policy
from .deadlines import build_deadlines
from .services import (
    case_deadlines,
    get_primary_account,
    get_primary_hold,
    pending_recommendation,
    staff_can_access_case,
)
from .utils import format_inr, iso, jdump, jload, now_utc, parse_iso


def _rid(user_id: str, case_id: str, kind: str) -> str:
    return "rem_" + hashlib.sha1(f"{user_id}|{case_id}|{kind}".encode()).hexdigest()[:16]


def _fmt_date(iso_value: str | None) -> str:
    if not iso_value:
        return "—"
    return parse_iso(iso_value).strftime("%d %b %Y")


def _overdue_phrase(deadline: dict[str, Any]) -> str:
    days = abs(int(deadline.get("days_remaining", 0)))
    if deadline["status"] == "overdue":
        return f"overdue by {max(days, 1)} day{'s' if max(days, 1) != 1 else ''}"
    return f"due in {max(days, 0)} day{'s' if max(days, 0) != 1 else ''}"


def sync_reminders(conn: sqlite3.Connection) -> int:
    """Materialise deadline/action reminders. Idempotent; returns active count."""
    now = now_utc()
    users = [dict(r) for r in conn.execute("SELECT * FROM users ORDER BY display_order, id").fetchall()]
    cases = [dict(r) for r in conn.execute("SELECT * FROM cases ORDER BY id").fetchall()]
    desired: dict[tuple[str, str, str], dict[str, Any]] = {}

    for user in users:
        role = user["role"]
        for case in cases:
            if role == "holder":
                account = get_primary_account(conn, case["id"])
                if not account or account["holder_user_id"] != user["id"]:
                    continue
            elif not staff_can_access_case(user, case):
                continue
            hold = get_primary_hold(conn, case["id"])
            if not hold:
                continue
            deadlines, active, _ = case_deadlines(conn, case)
            by_key = {d["key"]: d for d in deadlines}
            doc_count = conn.execute("SELECT COUNT(*) AS n FROM documents WHERE case_id = ?", (case["id"],)).fetchone()["n"]
            pending = pending_recommendation(conn, case["id"])
            meta_base = {"case_number": case["case_number"], "case_id": case["id"]}

            def want(kind: str, title: str, body: str, due_at: str | None, extra: dict[str, Any] | None = None) -> None:
                meta = {**meta_base, **(extra or {})}
                desired[(user["id"], case["id"], kind)] = {"title": title, "body": body, "due_at": due_at, "meta": meta}

            if role == "holder":
                if not active:
                    continue
                resp = by_key.get("response")
                if resp and not resp["completed"] and resp["status"] in ("due_soon", "overdue"):
                    title = "Send your proof" if resp["status"] == "due_soon" else "Your reply is overdue"
                    want(
                        "response_due",
                        title,
                        f"For case {case['case_number']}, your reply is {_overdue_phrase(resp)} ({_fmt_date(resp['due_at'])}).",
                        resp["due_at"],
                        {"deadline": "response", "status": resp["status"]},
                    )
                dec = by_key.get("decision")
                if dec and not dec["completed"] and dec["status"] in ("due_soon", "overdue"):
                    if case["holder_responded_at"] or dec["status"] == "overdue":
                        title = "The bank must decide soon" if dec["status"] == "due_soon" else "Decision date has passed"
                        want(
                            "decision_due",
                            title,
                            f"The bank's decision on case {case['case_number']} is {_overdue_phrase(dec)} (planned date {_fmt_date(dec['due_at'])}).",
                            dec["due_at"],
                            {"deadline": "decision", "status": dec["status"]},
                        )
                continue

            if role == "analyst":
                dec = by_key.get("decision")
                if not active or pending:
                    continue
                if dec and dec["status"] in ("due_soon", "overdue"):
                    want(
                        "decision_due",
                        f"{'Overdue: decide' if dec['status'] == 'overdue' else 'Decision due soon'} — {case['case_number']}",
                        f"Decision on {case['case_number']} is {_overdue_phrase(dec)} ({_fmt_date(dec['due_at'])}). Review the proof and record a recommendation.",
                        dec["due_at"],
                        {"deadline": "decision", "status": dec["status"]},
                    )
                resp = by_key.get("response")
                if resp and resp["status"] == "overdue" and not case["holder_responded_at"] and doc_count == 0:
                    want(
                        "no_response",
                        f"No reply yet — {case['case_number']}",
                        f"The account holder's reply deadline passed on {_fmt_date(resp['due_at'])}. You can still record a recommendation; the decision date is {_fmt_date(dec['due_at']) if dec else '—'}.",
                        resp["due_at"],
                        {"deadline": "response", "status": "overdue"},
                    )
                continue

            if role == "approver":
                dec = by_key.get("decision")
                if pending:
                    amount_txt = f" for {format_inr(int(pending['amount_paise']))}" if pending.get("amount_paise") else ""
                    want(
                        "approval_pending",
                        f"Recommendation ready — {case['case_number']}",
                        f"{pending['recommended_by_name']} recommended {pending['outcome'].replace('_', ' ')}{amount_txt}. Decision due {_fmt_date(dec['due_at']) if dec else '—'}.",
                        dec["due_at"] if dec else None,
                        {"recommendation_id": pending["id"], "outcome": pending["outcome"]},
                    )
                elif active and dec and dec["status"] == "overdue":
                    want(
                        "decision_overdue",
                        f"Decision overdue — {case['case_number']}",
                        f"No decision has been recorded and the decision date passed on {_fmt_date(dec['due_at'])}.",
                        dec["due_at"],
                        {"deadline": "decision", "status": "overdue"},
                    )
                continue

            if role == "police":
                if not active:
                    continue
                maxd = by_key.get("max_hold")
                if case["status"] == "escalated" and not case["legal_hold_until"]:
                    want(
                        "police_direction",
                        f"Escalated — {case['case_number']}",
                        f"The bank has escalated this case. Direct the hold to continue, or record a direction, by {_fmt_date(maxd['due_at']) if maxd else 'the maximum date'}.",
                        maxd["due_at"] if maxd else None,
                        {"deadline": "max_hold", "status": "upcoming"},
                    )
                elif maxd and not maxd["completed"] and maxd["status"] in ("due_soon", "overdue") and not case["legal_hold_until"]:
                    want(
                        "police_direction",
                        f"Hold authority ending — {case['case_number']}",
                        f"The bank's hold on {case['case_number']} reaches its maximum on {_fmt_date(maxd['due_at'])}. Review whether a police direction is needed.",
                        maxd["due_at"],
                        {"deadline": "max_hold", "status": maxd["status"]},
                    )

    now_iso = iso(now)
    active_keys = 0
    for user in users:
        existing = {
            (r["case_id"], r["kind"]): dict(r)
            for r in conn.execute("SELECT * FROM reminders WHERE user_id = ?", (user["id"],)).fetchall()
        }
        for (uid, case_id, kind), data in desired.items():
            if uid != user["id"]:
                continue
            active_keys += 1
            meta_json = jdump(data["meta"])
            prev = existing.get((case_id, kind))
            if prev:
                changed = (
                    prev["title"] != data["title"]
                    or prev["body"] != data["body"]
                    or prev["due_at"] != data["due_at"]
                    or prev["meta_json"] != meta_json
                )
                if changed:
                    conn.execute(
                        "UPDATE reminders SET title = ?, body = ?, due_at = ?, meta_json = ?, updated_at = ?, read_at = NULL WHERE id = ?",
                        (data["title"], data["body"], data["due_at"], meta_json, now_iso, prev["id"]),
                    )
                else:
                    conn.execute("UPDATE reminders SET meta_json = ?, due_at = ? WHERE id = ?", (meta_json, data["due_at"], prev["id"]))
            else:
                conn.execute(
                    """INSERT INTO reminders (id, user_id, case_id, kind, title, body, due_at, meta_json, created_at, updated_at, read_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)""",
                    (_rid(uid, case_id, kind), uid, case_id, kind, data["title"], data["body"], data["due_at"], meta_json, now_iso, now_iso),
                )
        for (case_id, kind), row in existing.items():
            if (user["id"], case_id, kind) not in desired:
                conn.execute("DELETE FROM reminders WHERE id = ?", (row["id"],))
    conn.commit()
    return active_keys


def list_notifications(conn: sqlite3.Connection, user: dict[str, Any]) -> dict[str, Any]:
    sync_reminders(conn)
    rows = conn.execute(
        "SELECT * FROM reminders WHERE user_id = ? ORDER BY (read_at IS NOT NULL), updated_at DESC LIMIT 40",
        (user["id"],),
    ).fetchall()
    items = []
    for r in rows:
        item = dict(r)
        item["meta"] = jload(item.pop("meta_json"), {})
        item.pop("user_id", None)
        items.append(item)
    unread = sum(1 for i in items if not i["read_at"])
    return {"items": items, "unread": unread, "as_of": iso(now_utc())}


def mark_read(conn: sqlite3.Connection, user: dict[str, Any], reminder_id: str | None = None) -> None:
    now_iso = iso(now_utc())
    if reminder_id:
        conn.execute("UPDATE reminders SET read_at = COALESCE(read_at, ?) WHERE id = ? AND user_id = ?", (now_iso, reminder_id, user["id"]))
    else:
        conn.execute("UPDATE reminders SET read_at = COALESCE(read_at, ?) WHERE user_id = ?", (now_iso, user["id"]))
    conn.commit()
