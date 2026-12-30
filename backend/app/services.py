from __future__ import annotations

import sqlite3
from collections import defaultdict, deque
from typing import Any

from .db import get_policy, verify_audit_chain
from .deadlines import DeadlineContext, build_deadlines, has_overdue, next_deadline
from .documents import CATEGORY_LABELS, REQUIRED_CATEGORIES, SUGGESTED_CATEGORIES, build_proof_overview
from .tracing import Transaction, trace_money
from .utils import format_inr, iso, jload, mask_account, now_utc, parse_iso

STAFF_ROLES = ("analyst", "approver", "police")
BANK_ROLES = ("analyst", "approver")


class ApiError(Exception):
    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


# --------------------------------------------------------------------------- #
# Basic lookups and access
# --------------------------------------------------------------------------- #

def get_user_by_id(conn: sqlite3.Connection, user_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return dict(row) if row else None


def get_user_by_token(conn: sqlite3.Connection, token: str) -> dict[str, Any] | None:
    row = conn.execute(
        """SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?""",
        (token,),
    ).fetchone()
    return dict(row) if row else None


def get_case(conn: sqlite3.Connection, case_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM cases WHERE id = ?", (case_id,)).fetchone()
    return dict(row) if row else None


def get_primary_account(conn: sqlite3.Connection, case_id: str) -> dict[str, Any] | None:
    row = conn.execute(
        "SELECT * FROM accounts WHERE case_id = ? AND is_hold_target = 1 ORDER BY sort_order LIMIT 1",
        (case_id,),
    ).fetchone()
    return dict(row) if row else None


def get_account(conn: sqlite3.Connection, account_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM accounts WHERE id = ?", (account_id,)).fetchone()
    return dict(row) if row else None


def get_hold_for_account(conn: sqlite3.Connection, account_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM holds WHERE account_id = ?", (account_id,)).fetchone()
    return dict(row) if row else None


def get_primary_hold(conn: sqlite3.Connection, case_id: str) -> dict[str, Any] | None:
    account = get_primary_account(conn, case_id)
    if not account:
        return None
    return get_hold_for_account(conn, account["id"])


def staff_can_access_case(user: dict[str, Any], case: dict[str, Any]) -> bool:
    if user["role"] in BANK_ROLES:
        return case["bank_name"] == user["organisation"]
    if user["role"] == "police":
        return case["police_unit"] == user["organisation"]
    return False


def accessible_case_ids(conn: sqlite3.Connection, user: dict[str, Any]) -> list[str]:
    rows = conn.execute("SELECT * FROM cases ORDER BY created_at DESC").fetchall()
    return [r["id"] for r in rows if staff_can_access_case(user, dict(r))]


def require_staff_case(conn: sqlite3.Connection, user: dict[str, Any], case_id: str) -> dict[str, Any]:
    if user["role"] not in STAFF_ROLES:
        raise ApiError(403, "This area is for bank and police staff.")
    case = get_case(conn, case_id)
    if not case or not staff_can_access_case(user, case):
        raise ApiError(404, "Case not found.")
    return case


def require_holder_account(conn: sqlite3.Connection, user: dict[str, Any]) -> dict[str, Any]:
    if user["role"] != "holder":
        raise ApiError(403, "This page is for account holders.")
    row = conn.execute("SELECT * FROM accounts WHERE holder_user_id = ? LIMIT 1", (user["id"],)).fetchone()
    if not row:
        raise ApiError(404, "No account is linked to this login.")
    return dict(row)


# --------------------------------------------------------------------------- #
# Tracing + transactions
# --------------------------------------------------------------------------- #

def trace_case(conn: sqlite3.Connection, case_id: str) -> dict[str, Any]:
    accounts = [dict(r) for r in conn.execute("SELECT * FROM accounts WHERE case_id = ? ORDER BY sort_order, id", (case_id,)).fetchall()]
    internal = [a["id"] for a in accounts if a["entity_type"] in ("beneficiary", "intermediary")]
    rows = [dict(r) for r in conn.execute("SELECT * FROM transactions WHERE case_id = ? ORDER BY occurred_at, id", (case_id,)).fetchall()]
    txs = [
        Transaction(
            id=r["id"],
            from_account=r["from_account_id"],
            to_account=r["to_account_id"],
            amount_paise=int(r["amount_paise"]),
            occurred_at=r["occurred_at"],
            is_fraud_entry=bool(r["is_fraud_entry"]),
            channel=r["channel"],
            reference=r["reference"],
            description=r["description"],
        )
        for r in rows
    ]
    return trace_money(txs, internal)


def credit_reference(conn: sqlite3.Connection, case_id: str, account_id: str) -> tuple[int, str]:
    """Return (current expected amount, ISO date of first tainted credit).

    Amount is the remaining held amount where there is one, otherwise the
    originally traced amount. The date is the first tainted credit into the
    account, derived from the deterministic replay.
    """
    trace = trace_case(conn, case_id)
    hold = get_hold_for_account(conn, account_id)
    expected_amount = 0
    if hold:
        expected_amount = int(hold["amount_held_paise"]) or int(hold["traced_amount_paise"])
    first_tainted = None
    for edge in trace["edges"]:
        if edge["to_account"] == account_id and edge["tainted_amount_paise"] > 0:
            if first_tainted is None or edge["occurred_at"] < first_tainted:
                first_tainted = edge["occurred_at"]
    if not first_tainted:
        case = get_case(conn, case_id)
        first_tainted = case["incident_at"] if case else iso(now_utc())
    return expected_amount, first_tainted[:10]


# --------------------------------------------------------------------------- #
# Deadlines
# --------------------------------------------------------------------------- #

def case_deadlines(conn: sqlite3.Connection, case: dict[str, Any]) -> tuple[list[dict[str, Any]], bool, str | None]:
    hold = get_primary_hold(conn, case["id"])
    if not hold:
        return [], False, None
    bank_decision = conn.execute(
        """SELECT decided_at FROM outcomes
           WHERE case_id = ? AND source = 'bank_decision'
           ORDER BY decided_at DESC, rowid DESC LIMIT 1""",
        (case["id"],),
    ).fetchone()
    bank_decision_at = bank_decision["decided_at"] if bank_decision else None
    holds = conn.execute("SELECT * FROM holds WHERE case_id = ?", (case["id"],)).fetchall()
    active = any(h["status"] != "released" and int(h["amount_held_paise"]) > 0 for h in holds)
    ctx = DeadlineContext(
        hold_started_at=case["hold_started_at"],
        holder_responded_at=case["holder_responded_at"],
        legal_hold_until=case["legal_hold_until"],
        active_holds=active,
        bank_decision_at=bank_decision_at,
    )
    return build_deadlines(ctx, get_policy(conn)), active, bank_decision_at


# --------------------------------------------------------------------------- #
# Documents
# --------------------------------------------------------------------------- #

def document_summary(conn: sqlite3.Connection, doc_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM document_summaries WHERE document_id = ?", (doc_id,)).fetchone()
    if not row:
        return None
    return {
        "summary": row["summary"],
        "extracted": jload(row["extracted_json"], {}),
        "checks": jload(row["checks_json"], {}),
        "missing": jload(row["missing_json"], []),
        "flags": jload(row["flags_json"], []),
        "model": row["model"],
        "injection_detected": bool(row["injection_detected"]),
        "created_at": row["created_at"],
    }


def case_documents(conn: sqlite3.Connection, case_id: str) -> list[dict[str, Any]]:
    rows = [dict(r) for r in conn.execute("SELECT * FROM documents WHERE case_id = ? ORDER BY created_at DESC, rowid DESC", (case_id,)).fetchall()]
    out = []
    for d in rows:
        out.append(
            {
                "id": d["id"],
                "case_id": d["case_id"],
                "category": d["category"],
                "category_label": CATEGORY_LABELS.get(d["category"], "Document"),
                "original_name": d["original_name"],
                "mime_type": d["mime_type"],
                "size_bytes": d["size_bytes"],
                "uploader_role": d["uploader_role"],
                "uploaded_by": d["uploaded_by"],
                "created_at": d["created_at"],
                "status": d["status"],
                "sha256": d["sha256"],
                "summary": document_summary(conn, d["id"]),
            }
        )
    return out


def proof_overview(docs: list[dict[str, Any]]) -> dict[str, Any]:
    return build_proof_overview(docs)


# --------------------------------------------------------------------------- #
# Recommendations, outcomes, events
# --------------------------------------------------------------------------- #

def recommendation_list(conn: sqlite3.Connection, case_id: str) -> list[dict[str, Any]]:
    rows = conn.execute(
        """SELECT r.*, u.name AS recommended_by_name, d.name AS decided_by_name
           FROM recommendations r
           JOIN users u ON u.id = r.recommended_by
           LEFT JOIN users d ON d.id = r.decided_by
           WHERE r.case_id = ? ORDER BY r.recommended_at DESC, r.rowid DESC""",
        (case_id,),
    ).fetchall()
    out = []
    for r in rows:
        item = dict(r)
        item["recommended_by_role"] = "analyst"
        item["decided_by_role"] = "approver" if r["decided_by"] else None
        out.append(item)
    return out


def pending_recommendation(conn: sqlite3.Connection, case_id: str) -> dict[str, Any] | None:
    for rec in recommendation_list(conn, case_id):
        if rec["status"] == "pending":
            return rec
    return None


def outcome_list(conn: sqlite3.Connection, case_id: str, holder_visible_only: bool = False) -> list[dict[str, Any]]:
    sql = "SELECT * FROM outcomes WHERE case_id = ?"
    params: list[Any] = [case_id]
    if holder_visible_only:
        sql += " AND holder_visible = 1"
    sql += " ORDER BY decided_at DESC, rowid DESC"
    return [dict(r) for r in conn.execute(sql, params).fetchall()]


def event_list(conn: sqlite3.Connection, case_id: str, holder_only: bool = False, limit: int = 200) -> list[dict[str, Any]]:
    sql = "SELECT * FROM case_events WHERE case_id = ?"
    if holder_only:
        sql += " AND is_holder_visible = 1"
    sql += " ORDER BY created_at DESC, rowid DESC LIMIT ?"
    rows = conn.execute(sql, (case_id, limit)).fetchall()
    out = []
    for r in rows:
        item = dict(r)
        item["metadata"] = jload(r["metadata_json"], {})
        item.pop("metadata_json", None)
        item["is_holder_visible"] = bool(item["is_holder_visible"])
        out.append(item)
    return out


def add_event(
    conn: sqlite3.Connection,
    *,
    case_id: str,
    actor: dict[str, Any] | None,
    event_type: str,
    body: str,
    metadata: dict[str, Any] | None = None,
    holder_visible: bool = False,
    at: str | None = None,
) -> str:
    from uuid import uuid4
    from .utils import jdump

    event_id = f"evt_{uuid4().hex[:14]}"
    conn.execute(
        """INSERT INTO case_events
           (id, case_id, actor_id, actor_name, actor_role, event_type, body, metadata_json, is_holder_visible, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            event_id,
            case_id,
            actor["id"] if actor else None,
            actor["name"] if actor else "System",
            actor["role"] if actor else "system",
            event_type,
            body,
            jdump(metadata or {}),
            1 if holder_visible else 0,
            at or iso(now_utc()),
        ),
    )
    return event_id


# --------------------------------------------------------------------------- #
# Holder view
# --------------------------------------------------------------------------- #

def _holder_summary(summary: dict[str, Any] | None) -> dict[str, Any] | None:
    if not summary:
        return None
    return {
        "summary": summary["summary"],
        "extracted": {
            "document_type": summary["extracted"].get("document_type"),
            # Context quotes can contain internal narration from a statement;
            # the holder only needs the values that were compared.
            "amounts": [
                {"paise": a.get("paise"), "raw": a.get("raw")}
                for a in summary["extracted"].get("amounts", [])
            ],
            "dates": summary["extracted"].get("dates", []),
            "reference_ids": summary["extracted"].get("reference_ids", []),
            "parties": summary["extracted"].get("parties", []),
        },
        "checks": summary["checks"],
        "missing": summary["missing"],
        "flags": [
            {"code": f.get("code"), "message": f.get("message")}
            for f in summary.get("flags", [])
            if isinstance(f, dict)
        ],
        "model": summary["model"],
        "injection_detected": summary["injection_detected"],
        "created_at": summary["created_at"],
    }


def build_holder_view(conn: sqlite3.Connection, user: dict[str, Any]) -> dict[str, Any]:
    account = require_holder_account(conn, user)
    case = get_case(conn, account["case_id"])
    if not case:
        raise ApiError(404, "Case not found.")
    hold = get_hold_for_account(conn, account["id"])
    if not hold:
        raise ApiError(404, "No hold is recorded for this account.")
    trace = trace_case(conn, case["id"])
    trace_account = trace["accounts"].get(account["id"], {})
    total_balance = int(trace_account.get("balance_paise", 0))
    held = int(hold["amount_held_paise"])
    usable = max(total_balance - held, 0)
    deadlines, active, _ = case_deadlines(conn, case)
    nxt = next_deadline(deadlines)
    docs = case_documents(conn, case["id"])
    docs_holder = []
    for d in docs:
        item = dict(d)
        item["summary"] = _holder_summary(d["summary"])
        docs_holder.append(item)
    proof = proof_overview(docs)
    outcomes = outcome_list(conn, case["id"], holder_visible_only=True)
    for o in outcomes:
        if o["account_id"] not in (None, account["id"]):
            continue
    outcomes = [o for o in outcomes if o["account_id"] in (None, account["id"])]
    events = [e for e in event_list(conn, case["id"], holder_only=True, limit=40)]
    traceable = int(hold["traced_amount_paise"])
    return {
        "as_of": iso(now_utc()),
        "customer_name": user["name"],
        "case": {
            "id": case["id"],
            "case_number": case["case_number"],
            "title": case["title"],
            "bank_name": case["bank_name"],
            "police_unit": case["police_unit"],
            "status": case["status"],
            "incident_at": case["incident_at"],
            "hold_started_at": case["hold_started_at"],
            "holder_responded_at": case["holder_responded_at"],
        },
        "account": {
            "id": account["id"],
            "name": account["name"],
            "bank_name": account["bank_name"],
            "account_number_masked": mask_account(account["account_number"]),
            "ifsc": account["ifsc"],
        },
        "hold": {
            "id": hold["id"],
            "amount_held_paise": held,
            "usable_balance_paise": usable,
            "total_balance_paise": total_balance,
            "traced_amount_paise": traceable,
            "amount_released_paise": int(hold["amount_released_paise"]),
            "status": hold["status"],
            "reason_code": hold["reason_code"],
            "reason_params": jload(hold["reason_params_json"], {}),
            "ordered_by": hold["ordered_by"],
            "created_at": hold["created_at"],
            "updated_at": hold["updated_at"],
        },
        "deadlines": deadlines,
        "next_deadline": nxt,
        "has_overdue": has_overdue(deadlines),
        "active_hold": active,
        "documents": docs_holder,
        "proof": proof,
        "outcomes": outcomes,
        "events": events,
    }


# --------------------------------------------------------------------------- #
# Staff list + detail
# --------------------------------------------------------------------------- #

def _has_bank_decision(conn: sqlite3.Connection, case_id: str) -> bool:
    row = conn.execute(
        "SELECT 1 FROM outcomes WHERE case_id = ? AND source = 'bank_decision' LIMIT 1", (case_id,)
    ).fetchone()
    return row is not None


def _queue_state(
    case: dict[str, Any],
    hold: dict[str, Any] | None,
    docs_count: int,
    pending: dict[str, Any] | None,
    has_decision: bool = False,
) -> str:
    if not hold or hold["status"] == "released" or int(hold["amount_held_paise"]) == 0:
        return "resolved"
    if case["status"] == "escalated":
        return "escalated"
    if pending:
        return "awaiting_approval"
    if has_decision:
        # A final bank decision is on record, but part of the money is still held
        # (partial release or continued hold). It is no longer awaiting proof review.
        return "decided"
    if docs_count == 0:
        return "awaiting_holder"
    return "review_proof"


def staff_case_list(conn: sqlite3.Connection, user: dict[str, Any]) -> list[dict[str, Any]]:
    if user["role"] not in STAFF_ROLES:
        raise ApiError(403, "This area is for bank and police staff.")
    rows = conn.execute("SELECT * FROM cases").fetchall()
    out: list[dict[str, Any]] = []
    for r in rows:
        case = dict(r)
        if not staff_can_access_case(user, case):
            continue
        account = get_primary_account(conn, case["id"])
        hold = get_primary_hold(conn, case["id"])
        docs = conn.execute("SELECT id, category FROM documents WHERE case_id = ?", (case["id"],)).fetchall()
        pending = pending_recommendation(conn, case["id"])
        deadlines, active, _ = case_deadlines(conn, case)
        nxt = next_deadline(deadlines)
        state = _queue_state(case, hold, len(docs), pending, _has_bank_decision(conn, case["id"]))
        flags: list[str] = []
        if has_overdue(deadlines):
            flags.append("overdue")
        if pending and user["role"] == "approver":
            flags.append("awaiting_you")
        if user["role"] == "analyst" and state == "review_proof":
            flags.append("awaiting_you")
        last_event = conn.execute(
            "SELECT created_at FROM case_events WHERE case_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1",
            (case["id"],),
        ).fetchone()
        last_activity = last_event["created_at"] if last_event else case["updated_at"]
        priority = {
            "escalated": 1,
            "awaiting_approval": 2,
            "review_proof": 3,
            "awaiting_holder": 4,
            "decided": 5,
            "resolved": 6,
        }.get(state, 4)
        if "overdue" in flags and state not in ("resolved",):
            priority = 0
        elif state == "awaiting_approval" and user["role"] == "approver":
            priority = 0
        elif state == "review_proof" and user["role"] == "analyst":
            priority = 0
        out.append(
            {
                "id": case["id"],
                "case_number": case["case_number"],
                "title": case["title"],
                "bank_name": case["bank_name"],
                "police_unit": case["police_unit"],
                "incident_at": case["incident_at"],
                "status": case["status"],
                "queue_state": state,
                "flags": flags,
                "holder_name": account["name"] if account else "—",
                "account_number_masked": mask_account(account["account_number"]) if account else "—",
                "amount_held_paise": int(hold["amount_held_paise"]) if hold else 0,
                "traced_amount_paise": int(hold["traced_amount_paise"]) if hold else 0,
                "amount_released_paise": int(hold["amount_released_paise"]) if hold else 0,
                "amount_held_display": format_inr(int(hold["amount_held_paise"])) if hold else format_inr(0),
                "deadline": nxt,
                "deadlines": deadlines,
                "pending_recommendation": _rec_brief(pending),
                "documents_count": len(docs),
                "proof_status": "none" if not docs else ("ready" if "proof_invoice" in {d["category"] for d in docs} and "proof_delivery" in {d["category"] for d in docs} else "partial"),
                "updated_at": case["updated_at"],
                "last_activity_at": last_activity,
                "priority": priority,
            }
        )
    role = user["role"]
    if role == "approver":
        out.sort(key=lambda c: (0 if c["queue_state"] == "awaiting_approval" else 1, 0 if "overdue" in c["flags"] else 1, c["deadline"]["due_at"] if c["deadline"] else "9999", -c["amount_held_paise"]))
    elif role == "police":
        out.sort(key=lambda c: (0 if "overdue" in c["flags"] else 1, c["deadline"]["due_at"] if c["deadline"] else "9999", -c["amount_held_paise"]))
    else:
        out.sort(key=lambda c: (c["priority"], c["deadline"]["due_at"] if c["deadline"] else "9999", -c["amount_held_paise"]))
    return out


def _rec_brief(rec: dict[str, Any] | None) -> dict[str, Any] | None:
    if not rec:
        return None
    return {
        "id": rec["id"],
        "outcome": rec["outcome"],
        "amount_paise": rec["amount_paise"],
        "recommended_by_name": rec["recommended_by_name"],
        "recommended_at": rec["recommended_at"],
    }


def build_staff_detail(conn: sqlite3.Connection, user: dict[str, Any], case_id: str) -> dict[str, Any]:
    case = require_staff_case(conn, user, case_id)
    account = get_primary_account(conn, case["id"])
    hold = get_primary_hold(conn, case["id"])
    deadlines, active, bank_decision_at = case_deadlines(conn, case)
    nxt = next_deadline(deadlines)
    docs = case_documents(conn, case["id"])
    proof = proof_overview(docs)
    recs = recommendation_list(conn, case["id"])
    pending = next((r for r in recs if r["status"] == "pending"), None)
    outcomes = outcome_list(conn, case["id"])
    events = event_list(conn, case["id"], holder_only=False, limit=200)
    policy = get_policy(conn)
    trace = trace_case(conn, case["id"])
    trace_account = trace["accounts"].get(account["id"], {}) if account else {}
    total_balance = int(trace_account.get("balance_paise", 0))
    held = int(hold["amount_held_paise"]) if hold else 0
    usable = max(total_balance - held, 0)
    can_recommend = user["role"] == "analyst" and bool(hold) and active and pending is None
    can_decide = user["role"] == "approver" and pending is not None
    can_direct = user["role"] == "police" and bool(hold) and active
    last_outcome = outcomes[0] if outcomes else None
    state = _queue_state(case, hold, len(docs), pending, any(o["source"] == "bank_decision" for o in outcomes))
    return {
        "as_of": iso(now_utc()),
        "case": {
            "id": case["id"],
            "case_number": case["case_number"],
            "title": case["title"],
            "description": case["description"],
            "crime_type": case["crime_type"],
            "incident_at": case["incident_at"],
            "bank_name": case["bank_name"],
            "police_unit": case["police_unit"],
            "status": case["status"],
            "traced_amount_paise": int(case["traced_amount_paise"]),
            "reported_amount_paise": int(case["reported_amount_paise"]),
            "hold_started_at": case["hold_started_at"],
            "holder_responded_at": case["holder_responded_at"],
            "legal_hold_until": case["legal_hold_until"],
            "created_at": case["created_at"],
            "updated_at": case["updated_at"],
        },
        "queue_state": state,
        "account": {
            "id": account["id"],
            "name": account["name"],
            "bank_name": account["bank_name"],
            "account_number_masked": mask_account(account["account_number"]),
            "ifsc": account["ifsc"],
        } if account else None,
        "hold": {
            "id": hold["id"],
            "amount_held_paise": held,
            "usable_balance_paise": usable,
            "total_balance_paise": total_balance,
            "traceable_balance_paise": int(trace_account.get("tainted_balance_paise", 0)),
            "traced_amount_paise": int(hold["traced_amount_paise"]),
            "amount_released_paise": int(hold["amount_released_paise"]),
            "status": hold["status"],
            "reason_code": hold["reason_code"],
            "reason_params": jload(hold["reason_params_json"], {}),
            "ordered_by": hold["ordered_by"],
            "created_at": hold["created_at"],
            "updated_at": hold["updated_at"],
        } if hold else None,
        "active_hold": active,
        "deadlines": deadlines,
        "next_deadline": nxt,
        "has_overdue": has_overdue(deadlines),
        "documents": docs,
        "proof": proof,
        "recommendations": recs,
        "pending_recommendation": pending,
        "outcomes": outcomes,
        "latest_outcome": last_outcome,
        "events": events,
        "policy": policy,
        "bank_decision_at": bank_decision_at,
        "permissions": {
            "can_recommend": can_recommend,
            "can_decide": can_decide,
            "can_direct": can_direct,
            "can_comment": True,
            "can_view_tracing": True,
        },
        "role": user["role"],
    }


# --------------------------------------------------------------------------- #
# Tracing graph
# --------------------------------------------------------------------------- #

def build_tracing_view(conn: sqlite3.Connection, user: dict[str, Any], case_id: str) -> dict[str, Any]:
    case = require_staff_case(conn, user, case_id)
    trace = trace_case(conn, case["id"])
    account_rows = [dict(r) for r in conn.execute("SELECT * FROM accounts WHERE case_id = ? ORDER BY sort_order, id", (case["id"],)).fetchall()]
    account_map = {a["id"]: a for a in account_rows}
    primary_account = get_primary_account(conn, case["id"])
    primary_hold = get_primary_hold(conn, case["id"])

    # ---- layers: shortest tainted path from fraud-entry roots. Cycles are
    # allowed to curve backwards instead of pushing nodes into ever-later
    # columns. Clean-only funding sources sit one column to the left, and
    # clean-only outflows one column to the right.
    tainted_adj: dict[str, set[str]] = defaultdict(set)
    clean_edges: list[tuple[str, str]] = []
    tainted_sources: set[str] = set()
    tainted_targets: set[str] = set()
    for e in trace["edges"]:
        if e["amount_paise"] <= 0:
            continue
        if e["tainted_amount_paise"] > 0:
            tainted_adj[e["from_account"]].add(e["to_account"])
            tainted_sources.add(e["from_account"])
            tainted_targets.add(e["to_account"])
        else:
            clean_edges.append((e["from_account"], e["to_account"]))

    ids = [a["id"] for a in account_rows]
    layer: dict[str, int] = {}
    q: deque[str] = deque()
    for aid in ids:
        if aid in tainted_sources and aid not in tainted_targets:
            layer[aid] = 0
            q.append(aid)
    while q:
        cur = q.popleft()
        for nxt in sorted(tainted_adj.get(cur, set())):
            if nxt not in layer:
                layer[nxt] = layer[cur] + 1
                q.append(nxt)
    for _ in range(6):
        changed = False
        for frm, to in clean_edges:
            if frm in layer and to not in layer:
                layer[to] = layer[frm] + 1
                changed = True
            elif to in layer and frm not in layer:
                layer[frm] = max(0, layer[to] - 1)
                changed = True
        if not changed:
            break
    fallback_layer = (max(layer.values()) + 1) if layer else 0
    for a in account_rows:
        if a["id"] not in layer:
            layer[a["id"]] = 0 if not any(e["to_account"] == a["id"] for e in trace["edges"]) else fallback_layer
    min_layer = min(layer.values()) if layer else 0
    layer = {k: v - min_layer for k, v in layer.items()}

    nodes: list[dict[str, Any]] = []
    for a in account_rows:
        aid = a["id"]
        t = trace["accounts"].get(aid, {})
        is_hold_target = bool(a["is_hold_target"])
        db_hold = primary_hold if primary_account and primary_account["id"] == aid else None
        nodes.append(
            {
                "id": aid,
                "name": a["name"],
                "entity_type": a["entity_type"],
                "bank_name": a["bank_name"],
                "account_number_masked": mask_account(a["account_number"]) if a["account_number"] else "",
                "is_hold_target": is_hold_target,
                "layer": layer[aid],
                "sort_order": int(a["sort_order"]),
                "balance_paise": int(t.get("balance_paise", 0)),
                "traceable_paise": int(t.get("tainted_balance_paise", 0)),
                "clean_paise": int(t.get("clean_balance_paise", 0)),
                "held_paise": int(db_hold["amount_held_paise"]) if db_hold else 0,
                "released_paise": int(db_hold["amount_released_paise"]) if db_hold else 0,
                "packets": t.get("packets", []),
            }
        )
    edges = []
    for e in trace["edges"]:
        edges.append(
            {
                **e,
                "from_name": account_map[e["from_account"]]["name"] if e["from_account"] in account_map else e["from_account"],
                "to_name": account_map[e["to_account"]]["name"] if e["to_account"] in account_map else e["to_account"],
            }
        )
    max_layer_after = max((n["layer"] for n in nodes), default=0)
    return {
        "case_id": case["id"],
        "case_number": case["case_number"],
        "traced_amount_paise": trace["traced_amount_paise"],
        "total_tainted_remaining_paise": trace["total_tainted_remaining_paise"],
        "cash_withdrawn_total_paise": trace["cash_withdrawn_total_paise"],
        "cash_withdrawn_tainted_paise": trace["cash_withdrawn_tainted_paise"],
        "dissipated_tainted_paise": trace["dissipated_tainted_paise"],
        "dissipated_total_paise": trace["dissipated_total_paise"],
        "warnings": trace["warnings"],
        "nodes": nodes,
        "edges": edges,
        "layer_count": max_layer_after + 1,
    }


# --------------------------------------------------------------------------- #
# Audit
# --------------------------------------------------------------------------- #

def build_audit_view(conn: sqlite3.Connection, user: dict[str, Any], case_id: str | None = None, limit: int = 300) -> dict[str, Any]:
    if user["role"] not in STAFF_ROLES:
        raise ApiError(403, "Audit log is available to bank and police staff only.")
    ids = accessible_case_ids(conn, user)
    if case_id:
        if case_id not in ids:
            raise ApiError(404, "Case not found.")
        rows = conn.execute("SELECT * FROM audit_logs WHERE case_id = ? ORDER BY id DESC LIMIT ?", (case_id, limit)).fetchall()
    elif ids:
        placeholders = ",".join("?" for _ in ids)
        rows = conn.execute(
            f"SELECT * FROM audit_logs WHERE case_id IN ({placeholders}) OR case_id IS NULL ORDER BY id DESC LIMIT ?",
            (*ids, limit),
        ).fetchall()
    else:
        rows = conn.execute("SELECT * FROM audit_logs WHERE case_id IS NULL ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
    entries = []
    for r in rows:
        item = dict(r)
        item["metadata"] = jload(item.pop("metadata_json"), {})
        entries.append(item)
    return {
        "entries": entries,
        "chain_valid": verify_audit_chain(conn),
        "scope": "All cases at your organisation" if user["role"] in BANK_ROLES else "Cases shared with your police unit",
        "read_only": True,
    }
