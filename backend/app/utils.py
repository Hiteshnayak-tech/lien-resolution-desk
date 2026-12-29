from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from typing import Any


def now_utc() -> datetime:
    return datetime.now(timezone.utc).replace(microsecond=0)


def iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).replace(microsecond=0).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_iso(value: str) -> datetime:
    text = value.strip()
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    dt = datetime.fromisoformat(text)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def add_days(dt: datetime, days: int) -> datetime:
    return dt + timedelta(days=days)


def date_to_end_of_day(value: str) -> datetime:
    """Parse YYYY-MM-DD (or an ISO datetime) into a UTC end-of-day deadline."""
    if len(value) == 10:
        d = datetime.strptime(value, "%Y-%m-%d").replace(tzinfo=timezone.utc)
        return d.replace(hour=23, minute=59, second=59)
    return parse_iso(value)


def jdump(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def jload(value: str | None, default: Any = None) -> Any:
    if value is None or value == "":
        return default
    try:
        return json.loads(value)
    except (TypeError, ValueError):
        return default


def mask_account(account_number: str) -> str:
    digits = "".join(ch for ch in account_number if ch.isalnum())
    if len(digits) <= 4:
        return "••••" + digits
    return "••••" + digits[-4:]


def format_inr(paise: int) -> str:
    sign = "-" if paise < 0 else ""
    paise = abs(int(paise))
    rupees, frac = divmod(paise, 100)
    s = str(rupees)
    if len(s) > 3:
        last3, rest = s[-3:], s[:-3]
        groups: list[str] = []
        while len(rest) > 2:
            groups.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.insert(0, rest)
        s = ",".join(groups + [last3])
    return f"{sign}₹{s}.{frac:02d}"
