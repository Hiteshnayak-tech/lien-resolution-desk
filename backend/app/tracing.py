"""Deterministic FIFO money tracing.

There is no AI, randomness or floating point in this module.  Every amount is
an integer number of paise.  Money is represented as a queue of lots; a lot is
either clean or carries the identity of a fraud entry.  Debits consume the
oldest lots first.  Moving money creates new lots that reference the same
fraud origin, so a rupee can never be counted twice.
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass, field
from typing import Any, Iterable, Mapping


@dataclass(frozen=True)
class Transaction:
    id: str
    from_account: str
    to_account: str
    amount_paise: int
    occurred_at: str
    is_fraud_entry: bool = False
    channel: str = "transfer"
    reference: str = ""
    description: str = ""

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "from_account": self.from_account,
            "to_account": self.to_account,
            "amount_paise": self.amount_paise,
            "occurred_at": self.occurred_at,
            "is_fraud_entry": self.is_fraud_entry,
            "channel": self.channel,
            "reference": self.reference,
            "description": self.description,
        }


@dataclass
class Lot:
    tainted: bool
    amount_paise: int
    path: list[dict[str, Any]] = field(default_factory=list)
    origin_tx_id: str | None = None
    origin_amount_paise: int = 0

    def clone(self, amount_paise: int) -> "Lot":
        return Lot(
            tainted=self.tainted,
            amount_paise=amount_paise,
            path=[dict(step) for step in self.path],
            origin_tx_id=self.origin_tx_id,
            origin_amount_paise=self.origin_amount_paise,
        )


def trace_money(
    transactions: Iterable[Transaction | Mapping[str, Any]],
    internal_accounts: Iterable[str],
    opening_balances: Mapping[str, int] | None = None,
) -> dict[str, Any]:
    """Replay transactions in time order and return balances, holds and proof.

    ``internal_accounts`` are the accounts whose balance is simulated.  A
    transfer from an account outside that set is an inflow; a transfer to an
    account outside it is an outflow (money leaves the traced perimeter).
    Fraud entries must be inflows into the perimeter.
    """
    if not isinstance(internal_accounts, (set, frozenset, list, tuple)):
        raise TypeError("internal_accounts must be a collection of account ids")
    internal = set(internal_accounts)
    txs: list[Transaction] = []
    for item in transactions:
        tx = item if isinstance(item, Transaction) else Transaction(**item)
        if not isinstance(tx.amount_paise, int) or isinstance(tx.amount_paise, bool):
            raise TypeError(f"transaction {tx.id}: amount_paise must be an integer")
        if tx.amount_paise <= 0:
            raise ValueError(f"transaction {tx.id}: amount must be positive")
        if tx.to_account not in internal and tx.from_account not in internal:
            raise ValueError(f"transaction {tx.id}: neither account is in the traced perimeter")
        if tx.is_fraud_entry and tx.from_account in internal:
            raise ValueError(f"transaction {tx.id}: a fraud entry must be an inflow from outside the perimeter")
        txs.append(tx)

    # Time order, then a stable id tie-breaker so the replay is deterministic.
    txs.sort(key=lambda t: (t.occurred_at, t.id))

    queues: dict[str, deque[Lot]] = {account: deque() for account in internal}
    for account, amount in (opening_balances or {}).items():
        if account not in internal:
            continue
        if not isinstance(amount, int) or amount < 0:
            raise ValueError("opening balances must be non-negative integer paise")
        if amount:
            queues[account].append(Lot(tainted=False, amount_paise=amount))

    warnings: list[str] = []
    edges: list[dict[str, Any]] = []
    cash_withdrawn_total = 0
    cash_withdrawn_tainted = 0
    dissipated_tainted = 0
    dissipated_total = 0
    fraud_entries_total = 0
    fraud_entries_processed = 0

    for tx in txs:
        from_internal = tx.from_account in internal
        to_internal = tx.to_account in internal

        if tx.is_fraud_entry:
            fraud_entries_total += tx.amount_paise

        if not from_internal:
            # Inflow from outside the perimeter.
            dest = queues[tx.to_account]
            step = {
                "account_id": tx.to_account,
                "transaction_id": tx.id,
                "at": tx.occurred_at,
                "amount_paise": tx.amount_paise,
            }
            if tx.is_fraud_entry:
                dest.append(
                    Lot(
                        tainted=True,
                        amount_paise=tx.amount_paise,
                        path=[step],
                        origin_tx_id=tx.id,
                        origin_amount_paise=tx.amount_paise,
                    )
                )
                fraud_entries_processed += tx.amount_paise
                tainted_part, clean_part = tx.amount_paise, 0
            else:
                dest.append(Lot(tainted=False, amount_paise=tx.amount_paise, path=[step]))
                tainted_part, clean_part = 0, tx.amount_paise
            edges.append(_edge(tx, tx.amount_paise, tainted_part, clean_part))
            continue

        # Debit the source account, oldest lot first.
        source = queues[tx.from_account]
        remaining = tx.amount_paise
        moved: list[Lot] = []
        tainted_moved = 0
        clean_moved = 0
        while remaining > 0 and source:
            oldest = source[0]
            take = min(oldest.amount_paise, remaining)
            piece = oldest.clone(take)
            oldest.amount_paise -= take
            if oldest.amount_paise == 0:
                source.popleft()
            remaining -= take
            moved.append(piece)
            if piece.tainted:
                tainted_moved += take
            else:
                clean_moved += take

        processed = tx.amount_paise - remaining
        if remaining > 0:
            warnings.append(
                f"{tx.id}: {tx.from_account} had insufficient traced balance; "
                f"{_inr(remaining)} of {_inr(tx.amount_paise)} was not sent"
            )
        if processed == 0:
            edges.append(_edge(tx, 0, 0, 0))
            continue

        if to_internal:
            dest = queues[tx.to_account]
            for piece in moved:
                piece.path.append(
                    {
                        "account_id": tx.to_account,
                        "transaction_id": tx.id,
                        "at": tx.occurred_at,
                        "amount_paise": piece.amount_paise,
                    }
                )
                dest.append(piece)
        else:
            # Money leaves the perimeter (cash withdrawal or external payee).
            dissipated_total += processed
            dissipated_tainted += tainted_moved
            if tx.channel == "cash" or tx.to_account == "CASH":
                cash_withdrawn_total += processed
                cash_withdrawn_tainted += tainted_moved

        edges.append(_edge(tx, processed, tainted_moved, clean_moved))

    accounts_out: dict[str, dict[str, Any]] = {}
    for account in sorted(internal):
        lots = list(queues[account])
        balance = sum(lot.amount_paise for lot in lots)
        tainted = sum(lot.amount_paise for lot in lots if lot.tainted)
        packets = [
            {
                "origin_transaction_id": lot.origin_tx_id,
                "origin_amount_paise": lot.origin_amount_paise,
                "amount_paise": lot.amount_paise,
                "path": lot.path,
            }
            for lot in lots
            if lot.tainted
        ]
        accounts_out[account] = {
            "balance_paise": balance,
            "tainted_balance_paise": tainted,
            "clean_balance_paise": balance - tainted,
            "packets": packets,
        }

    traced_total = fraud_entries_total
    tainted_remaining = sum(a["tainted_balance_paise"] for a in accounts_out.values())
    # Defensive invariant: nothing can be created, and holdings can never
    # exceed the amount that entered as fraud proceeds.
    if tainted_remaining + dissipated_tainted != fraud_entries_processed:
        raise AssertionError("tainted money was not conserved during tracing")
    if fraud_entries_processed != traced_total:
        # Fraud entries are always external inflows, so this should not occur.
        raise AssertionError("fraud entries were not fully processed")
    if any(a["tainted_balance_paise"] > traced_total for a in accounts_out.values()):
        raise AssertionError("hold exceeds traced amount")

    return {
        "traced_amount_paise": traced_total,
        "accounts": accounts_out,
        "edges": edges,
        "total_tainted_remaining_paise": tainted_remaining,
        "cash_withdrawn_total_paise": cash_withdrawn_total,
        "cash_withdrawn_tainted_paise": cash_withdrawn_tainted,
        "dissipated_total_paise": dissipated_total,
        "dissipated_tainted_paise": dissipated_tainted,
        "warnings": warnings,
    }


def _edge(tx: Transaction, processed: int, tainted: int, clean: int) -> dict[str, Any]:
    return {
        "id": tx.id,
        "from_account": tx.from_account,
        "to_account": tx.to_account,
        "amount_paise": processed,
        "tainted_amount_paise": tainted,
        "clean_amount_paise": clean,
        "occurred_at": tx.occurred_at,
        "is_fraud_entry": tx.is_fraud_entry,
        "channel": tx.channel,
        "reference": tx.reference,
        "description": tx.description,
    }


def _inr(paise: int) -> str:
    rupees, frac = divmod(paise, 100)
    s = str(rupees)
    if len(s) > 3:
        last3, rest = s[-3:], s[:-3]
        groups = []
        while len(rest) > 2:
            groups.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.insert(0, rest)
        s = ",".join(groups + [last3])
    return f"INR {s}.{frac:02d}"
