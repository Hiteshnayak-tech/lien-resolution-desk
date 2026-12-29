from __future__ import annotations

import pytest

from app.tracing import Transaction, trace_money


def tx(i, frm, to, amount, at, fraud=False, channel="transfer"):
    return Transaction(
        id=i,
        from_account=frm,
        to_account=to,
        amount_paise=amount,
        occurred_at=f"2026-11-02T{at}:00Z",
        is_fraud_entry=fraud,
        channel=channel,
    )


def test_fifo_mixed_funds_and_hold_is_only_tainted_part():
    txs = [
        tx("T1", "WORLD", "A", 1_00_000, "09:00", fraud=True),
        tx("T2", "WORLD", "A", 50_000, "09:01"),
        tx("T3", "A", "SHOP", 80_000, "09:02"),
    ]
    out = trace_money(txs, {"A", "SHOP"})
    # FIFO sends 80,000 of the older tainted lot, leaving 20,000 tainted + 50,000 clean at A.
    assert out["accounts"]["A"]["tainted_balance_paise"] == 20_000
    assert out["accounts"]["A"]["balance_paise"] == 70_000
    assert out["accounts"]["SHOP"]["tainted_balance_paise"] == 80_000
    assert out["total_tainted_remaining_paise"] == 1_00_000


def test_clean_money_leaves_first_and_tainted_money_stays():
    txs = [
        tx("T1", "WORLD", "SHOP", 50_000, "09:00"),
        tx("T2", "WORLD", "SHOP", 1_00_000, "09:01", fraud=True),
        tx("T3", "SHOP", "SUPPLIER", 30_000, "09:02"),
    ]
    out = trace_money(txs, {"SHOP"})
    # FIFO spends clean money first: 20,000 clean remains, all 100,000 tainted remains.
    assert out["accounts"]["SHOP"]["clean_balance_paise"] == 20_000
    assert out["accounts"]["SHOP"]["tainted_balance_paise"] == 1_00_000
    assert out["accounts"]["SHOP"]["balance_paise"] == 1_20_000


def test_mixed_transfer_splits_into_tainted_and_clean_pieces():
    txs = [
        tx("T1", "WORLD", "A", 1_00_000, "09:00", fraud=True),
        tx("T2", "WORLD", "A", 60_000, "09:01"),
        tx("T3", "A", "SHOP", 1_25_000, "09:02"),
    ]
    out = trace_money(txs, {"A", "SHOP"})
    assert out["accounts"]["A"]["tainted_balance_paise"] == 0
    assert out["accounts"]["A"]["clean_balance_paise"] == 35_000
    assert out["accounts"]["SHOP"]["tainted_balance_paise"] == 1_00_000
    assert out["accounts"]["SHOP"]["clean_balance_paise"] == 25_000
    edge = next(e for e in out["edges"] if e["id"] == "T3")
    assert edge["tainted_amount_paise"] == 1_00_000
    assert edge["clean_amount_paise"] == 25_000


def test_split_never_counts_the_same_rupee_twice():
    txs = [
        tx("T1", "WORLD", "A", 1_00_000, "09:00", fraud=True),
        tx("T2", "A", "B", 40_000, "09:01"),
        tx("T3", "A", "C", 60_000, "09:02"),
        tx("T4", "B", "D", 25_000, "09:03"),
    ]
    out = trace_money(txs, {"A", "B", "C", "D"})
    assert out["accounts"]["A"]["tainted_balance_paise"] == 0
    assert out["accounts"]["B"]["tainted_balance_paise"] == 15_000
    assert out["accounts"]["C"]["tainted_balance_paise"] == 60_000
    assert out["accounts"]["D"]["tainted_balance_paise"] == 25_000
    assert out["total_tainted_remaining_paise"] == 1_00_000
    assert out["traced_amount_paise"] == 1_00_000
    assert all(a["tainted_balance_paise"] <= out["traced_amount_paise"] for a in out["accounts"].values())


def test_loop_does_not_duplicate_money():
    txs = [
        tx("T1", "WORLD", "A", 1_00_000, "09:00", fraud=True),
        tx("T2", "A", "B", 1_00_000, "09:01"),
        tx("T3", "B", "A", 60_000, "09:02"),
        tx("T4", "A", "B", 30_000, "09:03"),
    ]
    out = trace_money(txs, {"A", "B"})
    assert out["accounts"]["A"]["balance_paise"] == 30_000
    assert out["accounts"]["B"]["balance_paise"] == 70_000
    assert out["accounts"]["A"]["tainted_balance_paise"] + out["accounts"]["B"]["tainted_balance_paise"] == 1_00_000
    assert out["total_tainted_remaining_paise"] == 1_00_000
    assert len(out["accounts"]["A"]["packets"]) == 1
    path = out["accounts"]["A"]["packets"][0]["path"]
    assert [step["account_id"] for step in path] == ["A", "B", "A"]


def test_cash_withdrawal_removes_money_and_is_not_held():
    txs = [
        tx("T1", "WORLD", "A", 1_00_000, "09:00", fraud=True),
        tx("T2", "WORLD", "A", 20_000, "09:01"),
        tx("T3", "A", "CASH", 70_000, "09:02", channel="cash"),
    ]
    out = trace_money(txs, {"A"})
    assert out["cash_withdrawn_total_paise"] == 70_000
    assert out["cash_withdrawn_tainted_paise"] == 70_000
    assert out["accounts"]["A"]["tainted_balance_paise"] == 30_000
    assert out["accounts"]["A"]["clean_balance_paise"] == 20_000
    assert out["total_tainted_remaining_paise"] + out["dissipated_tainted_paise"] == 1_00_000


def test_time_order_is_enforced_even_if_input_is_unsorted():
    txs = [
        tx("T2", "A", "B", 50_000, "09:02"),
        tx("T1", "WORLD", "A", 1_00_000, "09:01", fraud=True),
        tx("T0", "WORLD", "A", 10_000, "09:00"),
    ]
    out = trace_money(txs, {"A", "B"})
    # 10,000 clean arrives first and is consumed by the 50,000 transfer; B gets
    # 10,000 clean + 40,000 tainted. A keeps 60,000 tainted.
    assert out["accounts"]["B"]["tainted_balance_paise"] == 40_000
    assert out["accounts"]["B"]["clean_balance_paise"] == 10_000
    assert out["accounts"]["A"]["tainted_balance_paise"] == 60_000


def test_external_outflow_dissipates_money():
    txs = [
        tx("T1", "WORLD", "A", 1_00_000, "09:00", fraud=True),
        tx("T2", "A", "OUTSIDE", 35_000, "09:01"),
    ]
    out = trace_money(txs, {"A"})
    assert out["accounts"]["A"]["tainted_balance_paise"] == 65_000
    assert out["dissipated_tainted_paise"] == 35_000
    assert out["dissipated_total_paise"] == 35_000


def test_insufficient_traced_balance_is_reported_not_created():
    txs = [
        tx("T1", "WORLD", "A", 10_000, "09:00"),
        tx("T2", "A", "B", 15_000, "09:01"),
    ]
    out = trace_money(txs, {"A", "B"})
    assert out["accounts"]["B"]["balance_paise"] == 10_000
    assert out["accounts"]["A"]["balance_paise"] == 0
    assert out["warnings"] and "insufficient" in out["warnings"][0]


def test_integer_paise_only():
    with pytest.raises(TypeError):
        trace_money([Transaction("T1", "WORLD", "A", 100.5, "2026-11-02T09:00:00Z")], {"A"})
    with pytest.raises(ValueError):
        trace_money([tx("T1", "WORLD", "A", 0, "09:00")], {"A"})


def test_fraud_entry_must_be_external_inflow():
    with pytest.raises(ValueError):
        trace_money([tx("T1", "A", "B", 100, "09:00", fraud=True)], {"A", "B"})


def test_shopkeeper_scenario_matches_expected_hold_and_usable_balance():
    """End-to-end fixture used by the seeded case and the UI."""
    txs = [
        tx("T01", "VICTIM", "KAVERI", 2_50_000, "09:30", fraud=True),
        tx("T02", "VICTIM", "NIMBUS", 2_00_000, "09:35", fraud=True),
        tx("T03", "CARD_SETTLEMENT", "ROHAN", 52_450, "09:40"),
        tx("T04", "KAVERI_SALES", "KAVERI", 1_00_000, "09:50"),
        tx("T05", "NIMBUS_RECEIPTS", "NIMBUS", 60_000, "10:00"),
        tx("T06", "ROHAN", "VIDYUT_SUPPLIER", 50_000, "10:05"),
        tx("T07", "NIMBUS", "CASH", 40_000, "10:12", channel="cash"),
        tx("T08", "NIMBUS", "KAVERI", 95_000, "10:25"),
        tx("T09", "KAVERI", "CASH", 30_000, "10:40", channel="cash"),
        tx("T10", "KAVERI", "NIMBUS", 80_000, "11:00"),
        tx("T11", "KAVERI", "ROHAN", 1_20_000, "11:10"),
        tx("T12", "NIMBUS", "ROHAN", 1_25_000, "11:25"),
        tx("T13", "KAVERI", "NIMBUS", 1_40_000, "11:40"),
        tx("T14", "NIMBUS", "ORBIT_PAYMENTS", 30_000, "12:00"),
        tx("T15", "KAVERI", "RAW_SUPPLIER", 75_000, "12:20"),
    ]
    out = trace_money(txs, {"KAVERI", "NIMBUS", "ROHAN"})
    assert out["traced_amount_paise"] == 4_50_000
    assert out["accounts"]["ROHAN"]["balance_paise"] == 2_47_450
    assert out["accounts"]["ROHAN"]["tainted_balance_paise"] == 1_85_000
    assert out["accounts"]["ROHAN"]["clean_balance_paise"] == 62_450
    assert out["accounts"]["NIMBUS"]["tainted_balance_paise"] == 90_000
    assert out["accounts"]["KAVERI"]["tainted_balance_paise"] == 0
    assert out["total_tainted_remaining_paise"] == 2_75_000
    assert out["cash_withdrawn_tainted_paise"] == 70_000
    assert out["warnings"] == []
    # Rohan's packets: two separate sources, 120,000 + 65,000.
    packets = out["accounts"]["ROHAN"]["packets"]
    assert sorted(p["origin_transaction_id"] for p in packets) == ["T01", "T02"]
    assert sorted(p["amount_paise"] for p in packets) == [65_000, 1_20_000]
    mixed_edge = next(e for e in out["edges"] if e["id"] == "T12")
    assert mixed_edge["amount_paise"] == 1_25_000
    assert mixed_edge["tainted_amount_paise"] == 65_000
    assert mixed_edge["clean_amount_paise"] == 60_000
