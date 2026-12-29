from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

from .utils import add_days, iso, now_utc, parse_iso


DUE_SOON_DAYS = 3


@dataclass
class DeadlineContext:
    hold_started_at: str | None
    holder_responded_at: str | None
    legal_hold_until: str | None
    active_holds: bool
    bank_decision_at: str | None


def build_deadlines(
    ctx: DeadlineContext,
    policy: dict[str, int],
    now: datetime | None = None,
) -> list[dict[str, Any]]:
    """Compute the three hold clocks. All arithmetic uses UTC datetimes."""
    if not ctx.hold_started_at:
        return []
    now = now or now_utc()
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    start = parse_iso(ctx.hold_started_at)
    responded = parse_iso(ctx.holder_responded_at) if ctx.holder_responded_at else None
    policy_max = add_days(start, policy["max_hold_days"])
    hold_until = parse_iso(ctx.legal_hold_until) if ctx.legal_hold_until else policy_max

    response_due = add_days(start, policy["response_days"])
    if responded:
        decision_due = min(add_days(responded, policy["decision_after_response_days"]), hold_until)
    else:
        decision_due = min(add_days(start, policy["decision_no_response_days"]), hold_until)

    # Once the bank has recorded a decision, the reply stage is closed even if
    # the holder never replied; it should no longer show as an overdue action.
    response_closed = bool(responded) or ctx.bank_decision_at is not None
    response_closed_at = ctx.holder_responded_at or (ctx.bank_decision_at if not responded else None)
    deadlines = [
        _entry("response", response_due, response_closed, response_closed_at, now),
        _entry(
            "decision",
            decision_due,
            ctx.bank_decision_at is not None,
            ctx.bank_decision_at,
            now,
        ),
        _entry(
            "max_hold",
            hold_until,
            not ctx.active_holds,
            iso(hold_until) if not ctx.active_holds else None,
            now,
        ),
    ]
    return deadlines


def _entry(key: str, due: datetime, completed: bool, completed_at: str | None, now: datetime) -> dict[str, Any]:
    if completed:
        status = "completed"
    elif now > due:
        status = "overdue"
    elif (due - now).total_seconds() <= DUE_SOON_DAYS * 86400:
        status = "due_soon"
    else:
        status = "upcoming"
    delta = (due - now).total_seconds()
    if delta >= 0:
        days = int(math.ceil(delta / 86400))
    else:
        days = -int(math.ceil(abs(delta) / 86400))
    return {
        "key": key,
        "due_at": iso(due),
        "status": status,
        "completed": completed,
        "completed_at": completed_at,
        "days_remaining": days,
    }


def next_deadline(deadlines: list[dict[str, Any]]) -> dict[str, Any] | None:
    for item in deadlines:
        if not item["completed"]:
            return item
    return None


def has_overdue(deadlines: list[dict[str, Any]]) -> bool:
    return any(item["status"] == "overdue" for item in deadlines)
