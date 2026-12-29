"""Synthetic demonstration data. No real bank, police or customer data."""

from __future__ import annotations

import hashlib
import random
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from .db import append_audit, init_db
from .documents import CATEGORY_LABELS, analyze_stored_document, new_stored_name, sanitize_filename
from .services import add_event, credit_reference, get_hold_for_account, trace_case
from .utils import format_inr, iso, jdump, now_utc

BANK = "Sahyadri Cooperative Bank"
PUNE_POLICE = "Pune Cyber Crime Cell"
MUMBAI_POLICE = "Mumbai Cyber Crime Cell"


def _day(now: datetime, days_ago: int, hour: int = 0, minute: int = 0) -> datetime:
    d = (now - timedelta(days=days_ago)).replace(hour=hour, minute=minute, second=0, microsecond=0)
    return d


def _make_pdf(path: Path, heading: str, lines: list[str]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    c = canvas.Canvas(str(path), pagesize=A4)
    width, height = A4
    c.setFillColorRGB(0.07, 0.10, 0.12)
    c.setFont("Helvetica-Bold", 15)
    c.drawString(50, height - 58, heading)
    c.setFont("Helvetica", 10)
    c.setStrokeColorRGB(0.78, 0.77, 0.73)
    c.line(50, height - 70, width - 50, height - 70)
    y = height - 96
    for line in lines:
        if line == "":
            y -= 9
            continue
        if y < 60:
            c.showPage()
            y = height - 60
            c.setFont("Helvetica", 10)
        if line.startswith("## "):
            c.setFont("Helvetica-Bold", 11)
            c.drawString(50, y, line[3:])
            c.setFont("Helvetica", 10)
        else:
            c.drawString(50, y, line)
        y -= 17
    c.setFont("Helvetica-Oblique", 8)
    c.setFillColorRGB(0.4, 0.4, 0.4)
    c.drawString(50, 34, "Synthetic demonstration document. Not a real invoice, delivery record or bank statement.")
    c.save()


def _wrap(draw, text: str, font, max_width: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    cur = ""
    for word in words:
        trial = (cur + " " + word).strip()
        if draw.textlength(trial, font=font) <= max_width or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def _make_chat_png(path: Path, day_text: str) -> None:
    from PIL import Image, ImageDraw, ImageFont

    path.parent.mkdir(parents=True, exist_ok=True)
    width, height = 760, 980
    img = Image.new("RGB", (width, height), "#F4F3EF")
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 22)
        bold = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 24)
        small = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 17)
    except OSError:
        font = ImageFont.load_default()
        bold = font
        small = font
    draw.rectangle([0, 0, width, 84], fill="#FFFFFF", outline="#D9D6CE")
    draw.text((28, 18), "Nimbus Digital Services", fill="#15191D", font=bold)
    draw.text((28, 50), "Business chat export · synthetic evidence", fill="#666B70", font=small)
    draw.text((width // 2, 112), day_text, fill="#666B70", font=small, anchor="mm")

    messages = [
        ("them", "We need 2 isolation transformers (25 kVA) and 1 industrial stabiliser. Can you deliver tomorrow?"),
        ("me", "Yes. Total is Rs 1,85,000 including 18% GST. Delivery by tomorrow evening."),
        ("them", "Please share the invoice. We will transfer the full amount from the company account today."),
        ("me", "Invoice KE-2026-1187 attached. Payment to Kulkarni Electricals, Sahyadri Cooperative Bank."),
        ("them", "Payment initiated for Rs 1,85,000. Please confirm once received."),
        ("me", "Received. Delivery scheduled for tomorrow at your Bengaluru warehouse."),
    ]
    y = 150
    for who, text in messages:
        max_text_width = 470
        lines = _wrap(draw, text, font, max_text_width)
        line_h = 29
        bubble_w = max(int(draw.textlength(line, font=font)) for line in lines) + 32
        bubble_h = len(lines) * line_h + 24
        x = 28 if who == "them" else width - 28 - bubble_w
        fill = "#E7E4DC" if who == "them" else "#DCE8F5"
        draw.rounded_rectangle([x, y, x + bubble_w, y + bubble_h], radius=14, fill=fill)
        ty = y + 11
        for line in lines:
            draw.text((x + 16, ty), line, fill="#15191D", font=font)
            ty += line_h
        y += bubble_h + 18
    draw.text((width // 2, height - 34), "Screenshot uploaded as supporting evidence", fill="#666B70", font=small, anchor="mm")
    img.save(path, format="PNG")


def _make_statement_csv(path: Path, rows: list[list[str]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    import csv

    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["Date", "Description", "Reference", "Debit", "Credit", "Balance"])
        for r in rows:
            w.writerow(r)


def _store_seed_document(
    conn: sqlite3.Connection,
    *,
    upload_dir: Path,
    case_id: str,
    account_id: str,
    uploader: dict[str, Any],
    category: str,
    filename: str,
    created_at: str,
    content_kind: str,
    pdf_heading: str = "",
    pdf_lines: list[str] | None = None,
    chat_day_text: str = "",
    csv_rows: list[list[str]] | None = None,
) -> dict[str, Any]:
    ext = Path(filename).suffix.lower()
    stored_name = new_stored_name(ext)
    dest = upload_dir / stored_name
    upload_dir.mkdir(parents=True, exist_ok=True)
    if content_kind == "pdf":
        _make_pdf(dest, pdf_heading, pdf_lines or [])
        mime = "application/pdf"
    elif content_kind == "png":
        _make_chat_png(dest, chat_day_text)
        mime = "image/png"
    elif content_kind == "csv":
        _make_statement_csv(dest, csv_rows or [])
        mime = "text/csv"
    else:
        raise ValueError(content_kind)
    data = dest.read_bytes()
    safe_name = sanitize_filename(filename)
    doc_id = "doc_" + hashlib.sha256(f"{case_id}|{filename}".encode()).hexdigest()[:12]
    conn.execute(
        """INSERT INTO documents
           (id, case_id, account_id, uploaded_by, uploader_role, category, original_name, stored_name, mime_type, size_bytes, sha256, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'uploaded', ?)""",
        (doc_id, case_id, account_id, uploader["id"], uploader["role"], category, safe_name, stored_name, mime, len(data), hashlib.sha256(data).hexdigest(), created_at),
    )
    expected_amount, expected_date = credit_reference(conn, case_id, account_id)
    result = analyze_stored_document(
        path=dest,
        mime_type=mime,
        category=category,
        filename=safe_name,
        expected_amount_paise=expected_amount,
        expected_date=expected_date,
    )
    conn.execute(
        """INSERT INTO document_summaries
           (document_id, summary, extracted_json, checks_json, missing_json, flags_json, model, injection_detected, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            doc_id,
            result["summary"],
            jdump(result["extracted"]),
            jdump(result["checks"]),
            jdump(result["missing"]),
            jdump(result["flags"]),
            result["model"],
            1 if result["injection_detected"] else 0,
            created_at,
        ),
    )
    conn.execute("UPDATE documents SET status = 'analyzed' WHERE id = ?", (doc_id,))
    return {"id": doc_id, "category": category, "label": CATEGORY_LABELS[category], "filename": safe_name}


def _insert_user(conn: sqlite3.Connection, user: dict[str, Any]) -> None:
    conn.execute(
        """INSERT INTO users (id, name, initials, role, title, organisation, email, account_id, display_order)
           VALUES (:id, :name, :initials, :role, :title, :organisation, :email, :account_id, :display_order)""",
        user,
    )


def _insert_account(conn: sqlite3.Connection, **kw: Any) -> None:
    fields = {
        "case_id", "name", "entity_type", "bank_name", "account_number", "ifsc",
        "holder_user_id", "is_hold_target", "sort_order", "id",
    }
    row = {k: kw.get(k) for k in fields}
    row["bank_name"] = row["bank_name"] or ""
    row["account_number"] = row["account_number"] or ""
    row["ifsc"] = row["ifsc"] or ""
    row["is_hold_target"] = 1 if row["is_hold_target"] else 0
    row["sort_order"] = row["sort_order"] or 0
    conn.execute(
        """INSERT INTO accounts (id, case_id, name, entity_type, bank_name, account_number, ifsc, holder_user_id, is_hold_target, sort_order)
           VALUES (:id, :case_id, :name, :entity_type, :bank_name, :account_number, :ifsc, :holder_user_id, :is_hold_target, :sort_order)""",
        row,
    )


def _insert_tx(conn: sqlite3.Connection, **kw: Any) -> None:
    row = {
        "id": kw["id"], "case_id": kw["case_id"], "from_account_id": kw.get("from_", kw.get("from")), "to_account_id": kw["to"],
        "amount_paise": kw.get("amount", kw.get("amount_paise")), "occurred_at": kw.get("at", kw.get("occurred_at")), "is_fraud_entry": 1 if kw.get("fraud") else 0,
        "channel": kw.get("channel", "transfer"), "reference": kw.get("reference", ""), "description": kw.get("description", ""),
    }
    conn.execute(
        """INSERT INTO transactions (id, case_id, from_account_id, to_account_id, amount_paise, occurred_at, is_fraud_entry, channel, reference, description)
           VALUES (:id, :case_id, :from_account_id, :to_account_id, :amount_paise, :occurred_at, :is_fraud_entry, :channel, :reference, :description)""",
        row,
    )


def _insert_case(conn: sqlite3.Connection, **kw: Any) -> None:
    row = {
        "id": kw["id"], "case_number": kw["case_number"], "title": kw["title"], "description": kw.get("description", ""),
        "crime_type": kw.get("crime_type", "Cyber fraud"), "incident_at": kw["incident_at"], "bank_name": kw.get("bank_name", BANK),
        "police_unit": kw.get("police_unit", PUNE_POLICE), "status": kw.get("status", "under_review"),
        "traced_amount_paise": kw["traced_amount_paise"], "reported_amount_paise": kw.get("reported_amount_paise", kw["traced_amount_paise"]),
        "hold_started_at": kw.get("hold_started_at"), "holder_responded_at": kw.get("holder_responded_at"),
        "legal_hold_until": None, "created_at": kw["created_at"], "updated_at": kw.get("updated_at", kw["created_at"]),
    }
    conn.execute(
        """INSERT INTO cases (id, case_number, title, description, crime_type, incident_at, bank_name, police_unit, status,
            traced_amount_paise, reported_amount_paise, hold_started_at, holder_responded_at, legal_hold_until, created_at, updated_at)
           VALUES (:id, :case_number, :title, :description, :crime_type, :incident_at, :bank_name, :police_unit, :status,
            :traced_amount_paise, :reported_amount_paise, :hold_started_at, :holder_responded_at, :legal_hold_until, :created_at, :updated_at)""",
        row,
    )


def _insert_hold_from_trace(conn: sqlite3.Connection, case_id: str, account_id: str, hold_started_at: str) -> dict[str, Any]:
    trace = trace_case(conn, case_id)
    account_trace = trace["accounts"][account_id]
    traced = int(account_trace["tainted_balance_paise"])
    if traced <= 0:
        raise RuntimeError(f"seed account {account_id} has no traceable balance")
    case = dict(conn.execute("SELECT * FROM cases WHERE id = ?", (case_id,)).fetchone())
    hold_id = "hold_" + case_id.split("_")[-1]
    first_credit = None
    for edge in trace["edges"]:
        if edge["to_account"] == account_id and edge["tainted_amount_paise"] > 0:
            if first_credit is None or edge["occurred_at"] < first_credit:
                first_credit = edge["occurred_at"]
    params = {
        "credit_date": (first_credit or case["incident_at"])[:10],
        "credit_amount_paise": traced,
        "credit_count": len(account_trace["packets"]),
    }
    conn.execute(
        """INSERT INTO holds (id, case_id, account_id, traced_amount_paise, amount_held_paise, amount_released_paise, status,
            reason_code, reason_params_json, ordered_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 0, 'active', 'traced_fraud_credit', ?, ?, ?, ?)""",
        (hold_id, case_id, account_id, traced, traced, jdump(params), case["bank_name"], hold_started_at, hold_started_at),
    )
    return {"hold_id": hold_id, "traced": traced, "params": params}


def _event(conn: sqlite3.Connection, case_id: str, actor: dict[str, Any] | None, event_type: str, body: str, at: str, holder_visible: bool = False, metadata: dict[str, Any] | None = None) -> None:
    add_event(conn, case_id=case_id, actor=actor, event_type=event_type, body=body, metadata=metadata, holder_visible=holder_visible, at=at)


def _audit(conn: sqlite3.Connection, case_id: str | None, actor: dict[str, Any] | None, action: str, entity_type: str, entity_id: str, at: str, metadata: dict[str, Any] | None = None) -> None:
    append_audit(conn, case_id=case_id, actor=actor, action=action, entity_type=entity_type, entity_id=entity_id, metadata=metadata, at=at)


def seed_database(conn: sqlite3.Connection, upload_dir: Path) -> bool:
    """Seed once. Returns True if rows were created."""
    init_db(conn)
    if conn.execute("SELECT 1 FROM users LIMIT 1").fetchone():
        return False
    upload_dir.mkdir(parents=True, exist_ok=True)
    now = now_utc()

    users = {
        "u_rohan": {"id": "u_rohan", "name": "Rohan Kulkarni", "initials": "RK", "role": "holder", "title": "Account holder", "organisation": "Kulkarni Electricals", "email": "rohan.kulkarni@example.test", "account_id": "ROHAN", "display_order": 1},
        "u_ananya": {"id": "u_ananya", "name": "Ananya Rao", "initials": "AR", "role": "holder", "title": "Account holder", "organisation": "Rao Design Studio", "email": "ananya.rao@example.test", "account_id": "ANANYA", "display_order": 2},
        "u_imran": {"id": "u_imran", "name": "Imran Shaikh", "initials": "IS", "role": "holder", "title": "Account holder", "organisation": "Shaikh Sports & Fitness", "email": "imran.shaikh@example.test", "account_id": "IMRAN", "display_order": 3},
        "u_aditi": {"id": "u_aditi", "name": "Aditi Sen", "initials": "AS", "role": "analyst", "title": "Bank analyst · Fraud risk", "organisation": BANK, "email": "aditi.sen@example.test", "account_id": None, "display_order": 10},
        "u_vikram": {"id": "u_vikram", "name": "Vikram Iyer", "initials": "VI", "role": "approver", "title": "Bank approver · Fraud risk", "organisation": BANK, "email": "vikram.iyer@example.test", "account_id": None, "display_order": 11},
        "u_kavita": {"id": "u_kavita", "name": "Inspector Kavita Deshmukh", "initials": "KD", "role": "police", "title": "Investigating officer", "organisation": PUNE_POLICE, "email": "kavita.deshmukh@example.test", "account_id": None, "display_order": 20},
    }
    for u in users.values():
        _insert_user(conn, u)
    aditi, vikram, kavita, rohan, ananya, imran = (users[k] for k in ("u_aditi", "u_vikram", "u_kavita", "u_rohan", "u_ananya", "u_imran"))

    # ------------------------------------------------------------------ CASE 1
    incident1 = _day(now, 58)
    cid1 = "case_0142"; case_no1 = "CASE-2026-0142"
    accounts1 = [
        {"id": "VICTIM_1", "name": "Meera Deshmukh", "entity_type": "victim", "bank_name": "Pune District Co-operative Bank", "account_number": "441022003881", "sort_order": 1},
        {"id": "CARD_SETTLEMENT", "name": "Card settlement receipts", "entity_type": "external", "bank_name": "Acquiring bank", "sort_order": 2},
        {"id": "CLEAN_KAVERI", "name": "Kaveri trade receipts", "entity_type": "external", "bank_name": "Trade debtors", "sort_order": 3},
        {"id": "CLEAN_NIMBUS", "name": "Nimbus client receipts", "entity_type": "external", "bank_name": "Trade debtors", "sort_order": 4},
        {"id": "KAVERI", "name": "Kaveri Trading Co.", "entity_type": "intermediary", "bank_name": "Deccan Urban Bank", "account_number": "902100114420", "sort_order": 5},
        {"id": "NIMBUS", "name": "Nimbus Digital Services", "entity_type": "intermediary", "bank_name": "FinTrust Bank", "account_number": "771209330015", "sort_order": 6},
        {"id": "ROHAN", "name": "Rohan Kulkarni · Kulkarni Electricals", "entity_type": "beneficiary", "bank_name": BANK, "account_number": "50100234567891", "ifsc": "SVCB0000421", "holder_user_id": "u_rohan", "is_hold_target": True, "sort_order": 7},
        {"id": "VIDYUT_SUPPLIER", "name": "Vidyut Components", "entity_type": "external", "bank_name": "Supplier", "sort_order": 8},
        {"id": "ORBIT_PAYMENTS", "name": "Orbit Payments", "entity_type": "external", "bank_name": "Payment aggregator", "sort_order": 9},
        {"id": "RAW_SUPPLIER", "name": "Raw material supplier", "entity_type": "external", "bank_name": "Supplier", "sort_order": 10},
        {"id": "CASH", "name": "Cash withdrawal", "entity_type": "cash", "bank_name": "ATM", "sort_order": 11},
    ]
    reported1 = 4_85_000 * 100
    _insert_case(conn, id=cid1, case_number=case_no1, title="Fake purchase order credit", description="A fraudulent investment payout was layered through two pass-through accounts. Part of it paid a genuine supplier invoice at Kulkarni Electricals.", incident_at=iso(incident1 + timedelta(hours=9, minutes=30)), bank_name=BANK, police_unit=PUNE_POLICE, status="under_review", traced_amount_paise=4_50_000 * 100, reported_amount_paise=reported1, hold_started_at=iso(now - timedelta(days=8)), holder_responded_at=iso(now - timedelta(days=2)), created_at=iso(now - timedelta(days=9)), updated_at=iso(now - timedelta(days=2)))
    for a in accounts1:
        _insert_account(conn, case_id=cid1, **a)

    def t1(idx: int, mins: int, frm: str, to: str, amount: int, desc: str, fraud: bool = False, channel: str = "transfer", ref: str = "") -> None:
        at = iso(incident1 + timedelta(hours=9, minutes=mins))
        _insert_tx(conn, id=f"C142-T{idx:02d}", case_id=cid1, from_=frm, to=to, amount=amount * 100, at=at, fraud=fraud, channel=channel, reference=ref or f"TXN/C142/{idx:02d}", description=desc)

    # minutes offset from 09:00 on the incident day
    t1(1, 30, "VICTIM_1", "KAVERI", 2_50_000, "NEFT · reported investment payout", True, "neft", "NEFT/C142/884120")
    t1(2, 35, "VICTIM_1", "NIMBUS", 2_00_000, "IMPS · reported investment payout", True, "imps", "IMPS/C142/884137")
    t1(3, 40, "CARD_SETTLEMENT", "ROHAN", 52_450, "Card settlement · prior week sales", False, "settlement", "SETL/C142/5510")
    t1(4, 50, "CLEAN_KAVERI", "KAVERI", 1_00_000, "Genuine trade receipt", False, "neft", "NEFT/C142/5518")
    t1(5, 60, "CLEAN_NIMBUS", "NIMBUS", 60_000, "Genuine client receipt", False, "neft", "NEFT/C142/5521")
    t1(6, 65, "ROHAN", "VIDYUT_SUPPLIER", 50_000, "Supplier payment · copper windings", False, "neft", "NEFT/C142/5530")
    t1(7, 72, "NIMBUS", "CASH", 40_000, "ATM cash withdrawal · 4 x ₹10,000", False, "cash", "ATM/C142/7710")
    t1(8, 85, "NIMBUS", "KAVERI", 95_000, "Inter-account transfer", False, "imps", "IMPS/C142/885001")
    t1(9, 100, "KAVERI", "CASH", 30_000, "Cash withdrawal at branch", False, "cash", "ATM/C142/7714")
    t1(10, 120, "KAVERI", "NIMBUS", 80_000, "Return transfer · invoice part-payment", False, "imps", "IMPS/C142/885420")
    t1(11, 130, "KAVERI", "ROHAN", 1_20_000, "Advance against invoice KE-2026-1187", False, "neft", "NEFT/C142/886104")
    t1(12, 145, "NIMBUS", "ROHAN", 1_25_000, "Advance against invoice KE-2026-1187", False, "neft", "NEFT/C142/886231")
    t1(13, 160, "KAVERI", "NIMBUS", 1_40_000, "Inter-account transfer", False, "imps", "IMPS/C142/886502")
    t1(14, 180, "NIMBUS", "ORBIT_PAYMENTS", 30_000, "Wallet top-up via payment aggregator", False, "upi", "UPI/C142/99145")
    t1(15, 200, "KAVERI", "RAW_SUPPLIER", 75_000, "Raw material purchase", False, "neft", "NEFT/C142/886711")
    h1 = _insert_hold_from_trace(conn, cid1, "ROHAN", iso(now - timedelta(days=8)))
    conn.execute("UPDATE cases SET traced_amount_paise = (SELECT traced_amount_paise FROM holds WHERE case_id = ?) WHERE id = ?", (cid1, cid1))

    incident_day_text = incident1.strftime("%d %b %Y")
    doc_time_base = now - timedelta(days=2)
    docs1 = [
        _store_seed_document(conn, upload_dir=upload_dir, case_id=cid1, account_id="ROHAN", uploader=rohan, category="proof_invoice", filename="Invoice-KE-2026-1187.pdf", created_at=iso(doc_time_base), content_kind="pdf",
            pdf_heading="KULKARNI ELECTRICALS · TAX INVOICE",
            pdf_lines=[
                "From: Kulkarni Electricals, 14 Laxmi Road, Pune 411002",
                "GSTIN: 27ABCDE1234F1Z5",
                "Bill to: Nimbus Digital Services, 8th Floor, Residency Road, Bengaluru 560025",
                f"Invoice No.: KE-2026-1187",
                f"Invoice Date: {(incident1 - timedelta(days=1)).strftime('%d %b %Y')}",
                "Place of supply: Karnataka (IGST)",
                "",
                "## Line items",
                "1. 2 x 25 kVA copper wound isolation transformer — Rs 1,40,000.00",
                "2. 1 x Industrial voltage stabiliser (63 A) — Rs 16,779.66",
                "Subtotal: Rs 1,56,779.66",
                "IGST @ 18%: Rs 28,220.34",
                "Total: Rs 1,85,000.00",
                "",
                "Payment terms: 100% advance by NEFT or IMPS.",
                "Bank: Sahyadri Cooperative Bank, Laxmi Road branch",
                "Account name: Kulkarni Electricals",
                "Account number: 50100234567891 · IFSC: SVCB0000421",
                "Authorised signatory: Rohan Kulkarni",
            ]),
        _store_seed_document(conn, upload_dir=upload_dir, case_id=cid1, account_id="ROHAN", uploader=rohan, category="proof_delivery", filename="Delivery-Note-KE-DN-1187.pdf", created_at=iso(doc_time_base + timedelta(minutes=4)), content_kind="pdf",
            pdf_heading="KULKARNI ELECTRICALS · DELIVERY NOTE",
            pdf_lines=[
                "From: Kulkarni Electricals, 14 Laxmi Road, Pune 411002",
                "Delivered to: Nimbus Digital Services, Bengaluru warehouse",
                "Delivery Note No.: KE-DN-1187",
                f"Delivery Date: {incident_day_text}",
                "Against Invoice: KE-2026-1187",
                "Vehicle: MH12 AB 4421 · Driver: S. Gaikwad",
                "",
                "## Items delivered",
                "2 x 25 kVA copper wound isolation transformer — serials KE-8841, KE-8842",
                "1 x Industrial voltage stabiliser (63 A) — serial KE-1190",
                "Order value: Rs 1,85,000.00",
                "",
                "Received by: Ramesh Sharma (Nimbus Digital Services)",
                "Received in good condition. Two cartons, factory sealed.",
                "Recipient acknowledgement: signed gate pass and warehouse stamp attached.",
            ]),
        _store_seed_document(conn, upload_dir=upload_dir, case_id=cid1, account_id="ROHAN", uploader=rohan, category="proof_chat", filename="Chat-Nimbus-order.png", created_at=iso(doc_time_base + timedelta(minutes=8)), content_kind="png", chat_day_text=incident_day_text),
        _store_seed_document(conn, upload_dir=upload_dir, case_id=cid1, account_id="ROHAN", uploader=rohan, category="statement", filename="Sahyadri-statement-Nov.csv", created_at=iso(doc_time_base + timedelta(minutes=12)), content_kind="csv",
            csv_rows=[
                [iso(incident1 - timedelta(days=1))[:10], "Opening balance", "OPEN", "", "", "41000.00"],
                [iso(incident1)[:10], "Card settlement prior week", "SETL/C142/5510", "", "52450.00", "93450.00"],
                [iso(incident1)[:10], "NEFT Vidyut Components", "NEFT/C142/5530", "50000.00", "", "43450.00"],
                [iso(incident1)[:10], "NEFT Kaveri Trading Co", "NEFT/C142/886104", "", "120000.00", "163450.00"],
                [iso(incident1)[:10], "NEFT Nimbus Digital Services", "NEFT/C142/886231", "", "125000.00", "288450.00"],
                [iso(incident1)[:10], "GST payment", "GST/C142/11", "41000.00", "", "247450.00"],
            ]),
    ]
    _event(conn, cid1, None, "case_created", "Case opened from a cyber-fraud complaint.", iso(now - timedelta(days=9)), False)
    _event(conn, cid1, None, "hold_placed", f"A hold of {format_inr(h1['traced'])} was placed on your account.", iso(now - timedelta(days=8)), True, {"amount_paise": h1["traced"]})
    for i, d in enumerate(docs1):
        _event(conn, cid1, rohan, "proof_uploaded", f"Uploaded {d['label'].lower()}: {d['filename']}", iso(doc_time_base + timedelta(minutes=i * 4)), True, {"category": d["category"], "document_id": d["id"]})
    _event(conn, cid1, aditi, "comment", "Invoice and delivery note look consistent on amount. I will check the chat screenshot manually and finish the recommendation.", iso(now - timedelta(days=1, hours=3)), False)
    _event(conn, cid1, kavita, "comment", "Complaint copy received. The two pass-through accounts are part of the same FIR. Keep this desk updated before the decision date.", iso(now - timedelta(hours=20)), False)
    _audit(conn, cid1, aditi, "case.created", "case", cid1, iso(now - timedelta(days=9)), {"case_number": case_no1})
    _audit(conn, cid1, None, "hold.placed", "hold", h1["hold_id"], iso(now - timedelta(days=8)), {"amount_paise": h1["traced"], "account_id": "ROHAN", "ordered_by": BANK})
    for i, d in enumerate(docs1):
        _audit(conn, cid1, rohan, "document.uploaded", "document", d["id"], iso(doc_time_base + timedelta(minutes=i * 4)), {"category": d["category"], "filename": d["filename"], "sha256": hashlib.sha256(d["filename"].encode()).hexdigest()[:16]})
    _audit(conn, cid1, aditi, "comment.added", "case", cid1, iso(now - timedelta(days=1, hours=3)), {"preview": "Invoice and delivery note look consistent on amount."})
    _audit(conn, cid1, kavita, "comment.added", "case", cid1, iso(now - timedelta(hours=20)), {"preview": "Complaint copy received."})

    # ------------------------------------------------------------------ CASE 2
    cid2 = "case_0138"; case_no2 = "CASE-2026-0138"
    incident2 = _day(now, 26, 11, 5)
    _insert_case(conn, id=cid2, case_number=case_no2, title="Unrecognised transfer from payment aggregator", description="A salary account received an unexplained transfer from an aggregator account named in a cyber-fraud complaint.", incident_at=iso(incident2), bank_name=BANK, police_unit=MUMBAI_POLICE, traced_amount_paise=42_500 * 100, reported_amount_paise=42_500 * 100, hold_started_at=iso(now - timedelta(days=24)), holder_responded_at=None, created_at=iso(now - timedelta(days=25)), updated_at=iso(now - timedelta(days=1)))
    for a in [
        {"id": "VICTIM_2", "name": "Complaint · job offer fee", "entity_type": "victim", "bank_name": "Another bank", "sort_order": 1},
        {"id": "FINEDGE", "name": "FinEdge Services", "entity_type": "intermediary", "bank_name": "FinTrust Bank", "account_number": "771209330099", "sort_order": 2},
        {"id": "ANANYA", "name": "Ananya Rao", "entity_type": "beneficiary", "bank_name": BANK, "account_number": "50100234990217", "ifsc": "SVCB0000421", "holder_user_id": "u_ananya", "is_hold_target": True, "sort_order": 3},
        {"id": "SALARY", "name": "Design studio salary", "entity_type": "external", "bank_name": "Employer", "sort_order": 0},
    ]:
        _insert_account(conn, case_id=cid2, **a)
    t2_first = iso(incident2 - timedelta(days=1))
    _insert_tx(conn, id="C138-T01", case_id=cid2, from_="SALARY", to="ANANYA", amount_paise=20_000 * 100, occurred_at=t2_first, description="Monthly salary")
    _insert_tx(conn, id="C138-T02", case_id=cid2, from_="VICTIM_2", to="FINEDGE", amount_paise=42_500 * 100, occurred_at=iso(incident2), fraud=1 if False else True, reference="UPI/C138/40122", description="UPI · reported job-offer fee")
    _insert_tx(conn, id="C138-T03", case_id=cid2, from_="FINEDGE", to="ANANYA", amount_paise=42_500 * 100, occurred_at=iso(incident2 + timedelta(minutes=12)), reference="IMPS/C138/40155", description="IMPS credit from FinEdge Services")
    h2 = _insert_hold_from_trace(conn, cid2, "ANANYA", iso(now - timedelta(days=24)))
    rec2_time = iso(now - timedelta(days=1))
    rec2_reason = "No reply or proof has been received. The credit came from a pass-through account named in the same fraud complaint. Continue the hold while the reply window is reviewed."
    rec2_id = "rec_0138_1"
    conn.execute(
        """INSERT INTO recommendations (id, case_id, account_id, hold_id, outcome, amount_paise, reason, reason_hi, reason_mr, recommended_by, recommended_at, status)
           VALUES (?, ?, 'ANANYA', ?, 'continue_hold', NULL, ?, ?, ?, 'u_aditi', ?, 'pending')""",
        (
            rec2_id, cid2, h2["hold_id"], rec2_reason,
            "कोई प्रमाण या उत्तर नहीं मिला है। यह राशि उसी धोखाधड़ी शिकायत में चिह्नित पास-थ्रू खाते से आई है। उत्तर की समीक्षा तक होल्ड जारी रखें।",
            "कोणताही पुरावा किंवा उत्तर मिळालेले नाही. ही रक्कम त्याच फसवणूक तक्रारीतील चिन्हांकित पास-थ्रू खात्यातून आली आहे. उत्तराच्या पुनरावलोकनापर्यंत होल्ड कायम ठेवा.",
            rec2_time,
        ),
    )
    _event(conn, cid2, None, "case_created", "Case opened from a cyber-fraud complaint.", iso(now - timedelta(days=25)), False)
    _event(conn, cid2, None, "hold_placed", f"A hold of {format_inr(h2['traced'])} was placed on your account.", iso(now - timedelta(days=24)), True, {"amount_paise": h2["traced"]})
    _event(conn, cid2, aditi, "recommendation_submitted", "Recommended: continue hold. No reply or proof received; credit traced from a pass-through account in the same complaint.", rec2_time, False, {"outcome": "continue_hold"})
    _audit(conn, cid2, aditi, "case.created", "case", cid2, iso(now - timedelta(days=25)), {"case_number": case_no2})
    _audit(conn, cid2, None, "hold.placed", "hold", h2["hold_id"], iso(now - timedelta(days=24)), {"amount_paise": h2["traced"], "account_id": "ANANYA", "ordered_by": BANK})
    _audit(conn, cid2, aditi, "recommendation.submitted", "recommendation", rec2_id, rec2_time, {"outcome": "continue_hold", "amount_paise": None})

    # ------------------------------------------------------------------ CASE 3 (resolved)
    cid3 = "case_0121"; case_no3 = "CASE-2026-0121"
    incident3 = _day(now, 42)
    _insert_case(conn, id=cid3, case_number=case_no3, title="Marketplace refund credit", description="A marketplace refund for a returned gadget was caught by a batch lien after a seller account was misused.", incident_at=iso(incident3 + timedelta(hours=10)), bank_name=BANK, police_unit=PUNE_POLICE, status="resolved", traced_amount_paise=18_000 * 100, reported_amount_paise=18_000 * 100, hold_started_at=iso(now - timedelta(days=40)), holder_responded_at=iso(now - timedelta(days=35)), created_at=iso(now - timedelta(days=41)), updated_at=iso(now - timedelta(days=27)))
    for a in [
        {"id": "VICTIM_3", "name": "Complaint · marketplace buyer", "entity_type": "victim", "bank_name": "Another bank", "sort_order": 1},
        {"id": "QUICKREFUND", "name": "QuickRefund Marketplace", "entity_type": "intermediary", "bank_name": "FinTrust Bank", "account_number": "771209330211", "sort_order": 2},
        {"id": "IMRAN", "name": "Imran Shaikh · Shaikh Sports & Fitness", "entity_type": "beneficiary", "bank_name": BANK, "account_number": "50100234118804", "ifsc": "SVCB0000421", "holder_user_id": "u_imran", "is_hold_target": True, "sort_order": 4},
        {"id": "SALES3", "name": "Counter sales", "entity_type": "external", "bank_name": "Card receipts", "sort_order": 0},
    ]:
        _insert_account(conn, case_id=cid3, **a)
    _insert_tx(conn, id="C121-T01", case_id=cid3, from_="SALES3", to="IMRAN", amount_paise=12_000 * 100, occurred_at=iso(incident3 - timedelta(days=1)), description="Counter sales settlement")
    _insert_tx(conn, id="C121-T02", case_id=cid3, from_="VICTIM_3", to="QUICKREFUND", amount_paise=18_000 * 100, occurred_at=iso(incident3 + timedelta(hours=1)), fraud=True, reference="UPI/C121/77310", description="UPI · reported marketplace payment")
    _insert_tx(conn, id="C121-T03", case_id=cid3, from_="QUICKREFUND", to="IMRAN", amount_paise=18_000 * 100, occurred_at=iso(incident3 + timedelta(hours=4)), reference="IMPS/C121/77340", description="Marketplace refund for returned treadmill")
    h3 = _insert_hold_from_trace(conn, cid3, "IMRAN", iso(now - timedelta(days=40)))
    d3_time = now - timedelta(days=35)
    docs3 = [
        _store_seed_document(conn, upload_dir=upload_dir, case_id=cid3, account_id="IMRAN", uploader=imran, category="proof_invoice", filename="Refund-invoice-RF-8841.pdf", created_at=iso(d3_time), content_kind="pdf", pdf_heading="SHAIKH SPORTS & FITNESS · REFUND INVOICE",
            pdf_lines=[
                "From: Shaikh Sports & Fitness, FC Road, Pune 411005",
                "GSTIN: 27AAECS9988B1Z2",
                "Bill to: QuickRefund Marketplace, Mumbai",
                "Invoice No.: RF-8841",
                f"Invoice Date: {(incident3 - timedelta(days=1)).strftime('%d %b %Y')}",
                "Item: Treadmill TX-220 (returned, unused)",
                "Refund value: Rs 18,000.00",
                "Total: Rs 18,000.00",
                "Refund route: original payment method via QuickRefund Marketplace.",
            ]),
        _store_seed_document(conn, upload_dir=upload_dir, case_id=cid3, account_id="IMRAN", uploader=imran, category="proof_delivery", filename="Pickup-receipt-RF-8841.pdf", created_at=iso(d3_time + timedelta(minutes=5)), content_kind="pdf", pdf_heading="QUICKREFUND · RETURN PICKUP RECEIPT",
            pdf_lines=[
                "From: QuickRefund Marketplace logistics",
                "Received from: Shaikh Sports & Fitness",
                "Pickup Receipt No.: DN-8841",
                f"Pickup Date: {incident3.strftime('%d %b %Y')}",
                "Against Invoice: RF-8841",
                "Item collected: 1 x Treadmill TX-220, original packaging",
                "Order value: Rs 18,000.00",
                "Received by: QuickRefund hub (acknowledgement scanned).",
                "Refund approved to original payment method.",
            ]),
    ]
    rec3_id = "rec_0121_1"
    rec3_reason = "The invoice, pickup receipt and marketplace chat match the held amount and credit date. The credit is a genuine refund for a returned treadmill. Release the full hold."
    conn.execute(
        """INSERT INTO recommendations (id, case_id, account_id, hold_id, outcome, amount_paise, reason, reason_hi, reason_mr, recommended_by, recommended_at, status, decided_by, decided_at, decision_note)
           VALUES (?, ?, 'IMRAN', ?, 'release', NULL, ?, ?, ?, 'u_aditi', ?, 'approved', 'u_vikram', ?, 'Proof and amount checks are consistent. Approved for release.')""",
        (
            rec3_id, cid3, h3["hold_id"], rec3_reason,
            "इनवॉइस, पिकअप रसीद और चैट होल्ड राशि तथा क्रेडिट तिथि से मेल खाते हैं। यह लौटाए गए ट्रेडमिल की वास्तविक रिफंड राशि है। पूरा होल्ड जारी करें।",
            "इनव्हॉइस, पिकअप पावती आणि चॅट होल्ड रक्कम व क्रेडिट तारखेशी जुळतात. ही परत केलेल्या ट्रेडमिलची खरी परतावा रक्कम आहे. संपूर्ण होल्ड सोडा.",
            iso(now - timedelta(days=29)), iso(now - timedelta(days=27)),
        ),
    )
    out3_id = "out_0121_1"
    conn.execute(
        """INSERT INTO outcomes (id, case_id, account_id, hold_id, outcome, amount_paise, reason, reason_hi, reason_mr, source, recommendation_id, decided_by, decided_by_name, decided_by_role, decided_at, holder_visible)
           VALUES (?, ?, 'IMRAN', ?, 'release', ?, ?, ?, ?, 'bank_decision', ?, 'u_vikram', 'Vikram Iyer', 'approver', ?, 1)""",
        (
            out3_id, cid3, h3["hold_id"], 18_000 * 100, rec3_reason,
            "इनवॉइस, पिकअप रसीद और चैट होल्ड राशि तथा क्रेडिट तिथि से मेल खाते हैं। यह लौटाए गए ट्रेडमिल की वास्तविक रिफंड राशि है। पूरा होल्ड जारी करें।",
            "इनव्हॉइस, पिकअप पावती आणि चॅट होल्ड रक्कम व क्रेडिट तारखेशी जुळतात. ही परत केलेल्या ट्रेडमिलची खरी परतावा रक्कम आहे. संपूर्ण होल्ड सोडा.",
            rec3_id, iso(now - timedelta(days=27)),
        ),
    )
    conn.execute("UPDATE holds SET amount_held_paise = 0, amount_released_paise = traced_amount_paise, status = 'released', updated_at = ? WHERE id = ?", (iso(now - timedelta(days=27)), h3["hold_id"]))
    _event(conn, cid3, None, "case_created", "Case opened from a cyber-fraud complaint.", iso(now - timedelta(days=41)), False)
    _event(conn, cid3, None, "hold_placed", f"A hold of {format_inr(h3['traced'])} was placed on your account.", iso(now - timedelta(days=40)), True)
    for i, d in enumerate(docs3):
        _event(conn, cid3, imran, "proof_uploaded", f"Uploaded {d['label'].lower()}: {d['filename']}", iso(d3_time + timedelta(minutes=i * 5)), True, {"category": d["category"], "document_id": d["id"]})
    _event(conn, cid3, None, "decision", "Hold released in full.", iso(now - timedelta(days=27)), True, {"outcome": "release", "amount_paise": 18_000 * 100, "outcome_id": out3_id})
    _event(conn, cid3, aditi, "recommendation_submitted", "Recommended: release in full. Invoice and pickup receipt match the credit.", iso(now - timedelta(days=29)), False)
    _event(conn, cid3, vikram, "recommendation_approved", "Approved release in full.", iso(now - timedelta(days=27)), False, {"recommendation_id": rec3_id})
    _audit(conn, cid3, aditi, "case.created", "case", cid3, iso(now - timedelta(days=41)), {"case_number": case_no3})
    _audit(conn, cid3, None, "hold.placed", "hold", h3["hold_id"], iso(now - timedelta(days=40)), {"amount_paise": h3["traced"], "account_id": "IMRAN"})
    _audit(conn, cid3, imran, "document.uploaded", "document", docs3[0]["id"], iso(d3_time), {"category": "proof_invoice"})
    _audit(conn, cid3, imran, "document.uploaded", "document", docs3[1]["id"], iso(d3_time + timedelta(minutes=5)), {"category": "proof_delivery"})
    _audit(conn, cid3, aditi, "recommendation.submitted", "recommendation", rec3_id, iso(now - timedelta(days=29)), {"outcome": "release"})
    _audit(conn, cid3, vikram, "recommendation.approved", "recommendation", rec3_id, iso(now - timedelta(days=27)), {"outcome": "release", "amount_paise": 18_000 * 100, "outcome_id": out3_id})

    # ------------------------------------------------------------------ CASE 4 (fresh, no reply)
    cid4 = "case_0145"; case_no4 = "CASE-2026-0145"
    incident4 = _day(now, 5, 14, 20)
    _insert_case(conn, id=cid4, case_number=case_no4, title="Multiple UPI credits after job offer", description="Three UPI credits arrived after a job-offer chat. Two relate to a complaint; one appears to be a personal transfer.", incident_at=iso(incident4), bank_name=BANK, police_unit=MUMBAI_POLICE, traced_amount_paise=64_000 * 100, reported_amount_paise=75_000 * 100, hold_started_at=iso(now - timedelta(days=3)), created_at=iso(now - timedelta(days=4)), updated_at=iso(now - timedelta(days=3)))
    for a in [
        {"id": "VICTIM_4", "name": "Complaint · job offer", "entity_type": "victim", "bank_name": "Another bank", "sort_order": 1},
        {"id": "SWIFTPAY", "name": "SwiftPay Aggregator", "entity_type": "intermediary", "bank_name": "FinTrust Bank", "account_number": "771209330377", "sort_order": 2},
        {"id": "FARHAN", "name": "Farhan Qureshi", "entity_type": "beneficiary", "bank_name": BANK, "account_number": "50100234774052", "ifsc": "SVCB0000421", "holder_user_id": None, "is_hold_target": True, "sort_order": 4},
        {"id": "PERSONAL4", "name": "Personal transfer · friend", "entity_type": "external", "bank_name": "Another bank", "sort_order": 0},
    ]:
        _insert_account(conn, case_id=cid4, **a)
    _insert_tx(conn, id="C145-T01", case_id=cid4, from_="PERSONAL4", to="FARHAN", amount_paise=15_000 * 100, occurred_at=iso(incident4 - timedelta(days=2)), description="Personal transfer from friend")
    _insert_tx(conn, id="C145-T02", case_id=cid4, from_="VICTIM_4", to="SWIFTPAY", amount_paise=1_00_000 * 100, occurred_at=iso(incident4), fraud=True, reference="UPI/C145/99410", description="UPI · reported job-offer payment")
    _insert_tx(conn, id="C145-T03", case_id=cid4, from_="SWIFTPAY", to="FARHAN", amount_paise=64_000 * 100, occurred_at=iso(incident4 + timedelta(minutes=9)), reference="UPI/C145/99422", description="UPI credit from SwiftPay Aggregator")
    _insert_tx(conn, id="C145-T04", case_id=cid4, from_="SWIFTPAY", to="CASH", amount_paise=36_000 * 100, occurred_at=iso(incident4 + timedelta(minutes=25)), channel="cash", reference="ATM/C145/221", description="Cash withdrawal")
    h4 = _insert_hold_from_trace(conn, cid4, "FARHAN", iso(now - timedelta(days=3)))
    _event(conn, cid4, None, "case_created", "Case opened from a cyber-fraud complaint.", iso(now - timedelta(days=4)), False)
    _event(conn, cid4, None, "hold_placed", f"A hold of {format_inr(h4['traced'])} was placed on your account.", iso(now - timedelta(days=3)), True, {"amount_paise": h4["traced"]})
    _audit(conn, cid4, None, "case.created", "case", cid4, iso(now - timedelta(days=4)), {"case_number": case_no4})
    _audit(conn, cid4, None, "hold.placed", "hold", h4["hold_id"], iso(now - timedelta(days=3)), {"amount_paise": h4["traced"], "account_id": "FARHAN"})

    # ------------------------------------------------------------------ CASE 5 (proof uploaded, awaiting analyst)
    cid5 = "case_0139"; case_no5 = "CASE-2026-0139"
    incident5 = _day(now, 20, 12, 10)
    _insert_case(conn, id=cid5, case_number=case_no5, title="Vendor settlement from a new buyer", description="A new buyer paid an equipment invoice through a payment account later named in a fraud complaint.", incident_at=iso(incident5), bank_name=BANK, police_unit=PUNE_POLICE, traced_amount_paise=31_500 * 100, reported_amount_paise=31_500 * 100, hold_started_at=iso(now - timedelta(days=12)), holder_responded_at=iso(now - timedelta(days=1)), created_at=iso(now - timedelta(days=13)), updated_at=iso(now - timedelta(days=1)))
    for a in [
        {"id": "VICTIM_5", "name": "Complaint · equipment deposit", "entity_type": "victim", "bank_name": "Another bank", "sort_order": 1},
        {"id": "METROCLAIMS", "name": "Metro Claims Services", "entity_type": "intermediary", "bank_name": "FinTrust Bank", "account_number": "771209330450", "sort_order": 2},
        {"id": "SNEHA", "name": "Sneha Patil · Patil Lab Supplies", "entity_type": "beneficiary", "bank_name": BANK, "account_number": "50100234912033", "ifsc": "SVCB0000421", "holder_user_id": None, "is_hold_target": True, "sort_order": 4},
        {"id": "SALES5", "name": "Regular customers", "entity_type": "external", "bank_name": "Card receipts", "sort_order": 0},
    ]:
        _insert_account(conn, case_id=cid5, **a)
    _insert_tx(conn, id="C139-T01", case_id=cid5, from_="SALES5", to="SNEHA", amount_paise=25_000 * 100, occurred_at=iso(incident5 - timedelta(hours=2)), description="Regular customer receipts")
    _insert_tx(conn, id="C139-T02", case_id=cid5, from_="VICTIM_5", to="METROCLAIMS", amount_paise=31_500 * 100, occurred_at=iso(incident5), fraud=True, reference="NEFT/C139/31005", description="NEFT · reported equipment deposit")
    _insert_tx(conn, id="C139-T03", case_id=cid5, from_="METROCLAIMS", to="SNEHA", amount_paise=31_500 * 100, occurred_at=iso(incident5 + timedelta(minutes=18)), reference="NEFT/C139/31022", description="NEFT · lab centrifuge invoice")
    h5 = _insert_hold_from_trace(conn, cid5, "SNEHA", iso(now - timedelta(days=12)))
    d5_time = now - timedelta(days=1)
    docs5 = [
        _store_seed_document(conn, upload_dir=upload_dir, case_id=cid5, account_id="SNEHA", uploader={"id": "u_sneha", "role": "holder"}, category="proof_invoice", filename="Invoice-PLS-2041.pdf", created_at=iso(d5_time), content_kind="pdf", pdf_heading="PATIL LAB SUPPLIES · TAX INVOICE",
            pdf_lines=[
                "From: Patil Lab Supplies, Shivajinagar, Pune 411005",
                "GSTIN: 27AABCP4411C1Z8",
                "Bill to: Metro Claims Services, Mumbai",
                "Invoice No.: PLS-2041",
                f"Invoice Date: {(incident5 - timedelta(days=1)).strftime('%d %b %Y')}",
                "Item: Compact laboratory centrifuge, model LC-8 (1 unit)",
                "Subtotal: Rs 26,694.92",
                "IGST @ 18%: Rs 4,805.08",
                "Total: Rs 31,500.00",
                "Payment terms: 100% advance.",
            ]),
        _store_seed_document(conn, upload_dir=upload_dir, case_id=cid5, account_id="SNEHA", uploader={"id": "u_sneha", "role": "holder"}, category="proof_delivery", filename="Delivery-challan-PLS-2041.pdf", created_at=iso(d5_time + timedelta(minutes=3)), content_kind="pdf", pdf_heading="PATIL LAB SUPPLIES · DELIVERY CHALLAN",
            pdf_lines=[
                "From: Patil Lab Supplies, Pune",
                "Delivered to: Metro Claims Services, Andheri East, Mumbai",
                "Delivery Note No.: DN-PLS-2041",
                f"Delivery Date: {incident5.strftime('%d %b %Y')}",
                "Against Invoice: PLS-2041",
                "Item: 1 x Compact laboratory centrifuge LC-8",
                "Order value: Rs 31,500.00",
                "Received by: A. Kulkarni (Metro Claims Services). Received in good condition.",
            ]),
    ]
    _event(conn, cid5, None, "case_created", "Case opened from a cyber-fraud complaint.", iso(now - timedelta(days=13)), False)
    _event(conn, cid5, None, "hold_placed", f"A hold of {format_inr(h5['traced'])} was placed on your account.", iso(now - timedelta(days=12)), True)
    for i, d in enumerate(docs5):
        _event(conn, cid5, {"id": "u_sneha", "name": "Sneha Patil", "role": "holder"}, "proof_uploaded", f"Uploaded {d['label'].lower()}: {d['filename']}", iso(d5_time + timedelta(minutes=i * 3)), True, {"category": d["category"], "document_id": d["id"]})
    _audit(conn, cid5, None, "case.created", "case", cid5, iso(now - timedelta(days=13)), {"case_number": case_no5})
    _audit(conn, cid5, None, "hold.placed", "hold", h5["hold_id"], iso(now - timedelta(days=12)), {"amount_paise": h5["traced"], "account_id": "SNEHA"})
    _audit(conn, cid5, {"id": "u_sneha", "name": "Sneha Patil", "role": "holder"}, "document.uploaded", "document", docs5[0]["id"], iso(d5_time), {"category": "proof_invoice"})
    _audit(conn, cid5, {"id": "u_sneha", "name": "Sneha Patil", "role": "holder"}, "document.uploaded", "document", docs5[1]["id"], iso(d5_time + timedelta(minutes=3)), {"category": "proof_delivery"})
    _audit(conn, None, None, "policy.initialised", "deadline_policy", "1", iso(now - timedelta(days=60)), {"response_days": 20, "decision_after_response_days": 10, "decision_no_response_days": 30, "max_hold_days": 60})
    conn.commit()
    return True
