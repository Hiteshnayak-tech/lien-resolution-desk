from __future__ import annotations

import hashlib
import os
import secrets
import sqlite3
from datetime import timedelta
from pathlib import Path
from typing import Any, Literal
from uuid import uuid4

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .db import DEFAULT_POLICY, append_audit, connect, get_policy, init_db
from .deadlines import next_deadline
from .documents import (
    CATEGORY_LABELS,
    HOLDER_CATEGORIES,
    MAX_UPLOAD_BYTES,
    UploadValidationError,
    analyze_stored_document,
    build_proof_overview,
    new_stored_name,
    sanitize_filename,
    sniff_and_validate,
)
from .reminders import list_notifications, mark_read, sync_reminders
from .seed import seed_database
from .services import (
    ApiError,
    BANK_ROLES,
    STAFF_ROLES,
    accessible_case_ids,
    add_event,
    build_audit_view,
    build_holder_view,
    build_staff_detail,
    build_tracing_view,
    case_deadlines,
    case_documents,
    credit_reference,
    event_list,
    get_case,
    get_hold_for_account,
    get_primary_account,
    get_primary_hold,
    get_user_by_id,
    get_user_by_token,
    outcome_list,
    pending_recommendation,
    recommendation_list,
    require_holder_account,
    require_staff_case,
    staff_can_access_case,
    staff_case_list,
)
from .utils import date_to_end_of_day, format_inr, iso, jdump, now_utc, parse_iso

BACKEND_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIST = BACKEND_DIR.parent / "frontend" / "dist"
OUTCOME_LABELS = {
    "release": "Release in full",
    "partial_release": "Partial release",
    "continue_hold": "Continue hold",
    "escalate": "Escalate",
}


# --------------------------------------------------------------------------- #
# Request models
# --------------------------------------------------------------------------- #

class LoginIn(BaseModel):
    user_id: str = Field(min_length=1, max_length=80)


class RecommendationIn(BaseModel):
    outcome: Literal["release", "partial_release", "continue_hold", "escalate"]
    amount_paise: int | None = None
    reason: str = Field(min_length=10, max_length=2000)
    reason_hi: str | None = Field(default=None, max_length=2000)
    reason_mr: str | None = Field(default=None, max_length=2000)


class DecisionIn(BaseModel):
    note: str = Field(default="", max_length=1000)


class RejectIn(BaseModel):
    note: str = Field(min_length=3, max_length=1000)


class CommentIn(BaseModel):
    body: str = Field(min_length=2, max_length=2000)


class PoliceDirectionIn(BaseModel):
    reason: str = Field(min_length=10, max_length=2000)
    continue_until: str = Field(min_length=10, max_length=30)
    reason_hi: str | None = Field(default=None, max_length=2000)
    reason_mr: str | None = Field(default=None, max_length=2000)


class PolicyIn(BaseModel):
    response_days: int = Field(ge=1, le=365)
    decision_after_response_days: int = Field(ge=1, le=365)
    decision_no_response_days: int = Field(ge=1, le=365)
    max_hold_days: int = Field(ge=1, le=365)


# --------------------------------------------------------------------------- #
# Dependencies
# --------------------------------------------------------------------------- #

def get_db(request: Request):
    conn = connect(request.app.state.db_path)
    try:
        yield conn
    finally:
        conn.close()


def get_current_user(
    request: Request,
    conn: sqlite3.Connection = Depends(get_db),
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Sign in to continue.")
    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Sign in to continue.")
    user = get_user_by_token(conn, token)
    if not user:
        raise HTTPException(status_code=401, detail="Your session has expired. Sign in again.")
    request.state.token = token
    request.state.user = user
    return user


def require_roles(*roles: str):
    def dependency(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
        if user["role"] not in roles:
            raise HTTPException(status_code=403, detail="You do not have access to this action.")
        return user

    return dependency


# --------------------------------------------------------------------------- #
# App factory
# --------------------------------------------------------------------------- #

def create_app(
    db_path: str | Path | None = None,
    upload_dir: str | Path | None = None,
    *,
    seed: bool = True,
    serve_frontend: bool = True,
) -> FastAPI:
    resolved_db = Path(db_path or os.environ.get("DATABASE_PATH") or (BACKEND_DIR / "data" / "lien_resolution.db"))
    resolved_uploads = Path(upload_dir or os.environ.get("UPLOAD_DIR") or (BACKEND_DIR / "data" / "uploads"))
    resolved_db.parent.mkdir(parents=True, exist_ok=True)
    resolved_uploads.mkdir(parents=True, exist_ok=True)

    app = FastAPI(title="Lien Resolution Desk API", version="1.0.0", docs_url="/api/docs", openapi_url="/api/openapi.json")
    app.state.db_path = resolved_db
    app.state.upload_dir = resolved_uploads

    allowed_origins = [
        origin.strip()
        for origin in os.environ.get(
            "FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173"
        ).split(",")
        if origin.strip()
    ]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.exception_handler(ApiError)
    async def api_error_handler(_request: Request, exc: ApiError):
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})

    @app.exception_handler(UploadValidationError)
    async def upload_error_handler(_request: Request, exc: UploadValidationError):
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})

    # Initialise + seed once at startup, not per request.
    conn = connect(resolved_db)
    try:
        init_db(conn)
        if seed:
            seed_database(conn, resolved_uploads)
    finally:
        conn.close()

    # ------------------------------------------------------------------ auth
    @app.get("/api/health")
    def health():
        return {"status": "ok", "service": "lien-resolution-desk"}

    @app.get("/api/auth/personas")
    def personas(conn: sqlite3.Connection = Depends(get_db)):
        rows = conn.execute("SELECT * FROM users ORDER BY display_order, id").fetchall()
        return {
            "personas": [
                {
                    "id": r["id"],
                    "name": r["name"],
                    "initials": r["initials"],
                    "role": r["role"],
                    "title": r["title"],
                    "organisation": r["organisation"],
                }
                for r in rows
            ]
        }

    @app.post("/api/auth/demo-login")
    def demo_login(payload: LoginIn, conn: sqlite3.Connection = Depends(get_db)):
        user = get_user_by_id(conn, payload.user_id)
        if not user:
            raise HTTPException(status_code=404, detail="Demo persona not found.")
        token = secrets.token_urlsafe(32)
        now_iso = iso(now_utc())
        conn.execute("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)", (token, user["id"], now_iso))
        append_audit(conn, case_id=None, actor=user, action="auth.login", entity_type="user", entity_id=user["id"], metadata={"role": user["role"]})
        conn.commit()
        return {"token": token, "user": _public_user(user)}

    @app.post("/api/auth/logout")
    def logout(request: Request, conn: sqlite3.Connection = Depends(get_db), user: dict[str, Any] = Depends(get_current_user)):
        conn.execute("DELETE FROM sessions WHERE token = ?", (request.state.token,))
        conn.commit()
        return {"ok": True}

    @app.get("/api/auth/me")
    def me(user: dict[str, Any] = Depends(get_current_user)):
        return {"user": _public_user(user)}

    # ------------------------------------------------------------------ holder
    @app.get("/api/holder/case")
    def holder_case(user: dict[str, Any] = Depends(require_roles("holder")), conn: sqlite3.Connection = Depends(get_db)):
        view = build_holder_view(conn, user)
        sync_reminders(conn)
        return view

    @app.post("/api/holder/documents", status_code=201)
    async def holder_upload(
        request: Request,
        category: str = Form(...),
        file: UploadFile = File(...),
        user: dict[str, Any] = Depends(require_roles("holder")),
        conn: sqlite3.Connection = Depends(get_db),
    ):
        if user["role"] != "holder":
            raise HTTPException(status_code=403, detail="Only the account holder can upload proof here.")
        if category not in HOLDER_CATEGORIES:
            raise HTTPException(status_code=400, detail="Choose a valid document type.")
        account = require_holder_account(conn, user)
        case = get_case(conn, account["case_id"])
        if not case:
            raise HTTPException(status_code=404, detail="Case not found.")
        doc_count = conn.execute("SELECT COUNT(*) AS n FROM documents WHERE case_id = ?", (case["id"],)).fetchone()["n"]
        if doc_count >= 30:
            raise HTTPException(status_code=409, detail="This case has reached the 30-document limit.")
        content = await file.read(MAX_UPLOAD_BYTES + 1)
        mime, ext = sniff_and_validate(content, file.filename or "document")
        safe_name = sanitize_filename(file.filename or "document")
        stored_name = new_stored_name(ext)
        upload_root: Path = request.app.state.upload_dir
        upload_root.mkdir(parents=True, exist_ok=True)
        dest = (upload_root / stored_name).resolve()
        if dest.parent != upload_root.resolve():
            raise HTTPException(status_code=400, detail="Invalid file path.")
        dest.write_bytes(content)

        doc_id = "doc_" + uuid4().hex[:14]
        now = now_utc()
        now_iso = iso(now)
        try:
            conn.execute(
                """INSERT INTO documents (id, case_id, account_id, uploaded_by, uploader_role, category, original_name,
                       stored_name, mime_type, size_bytes, sha256, status, created_at)
                   VALUES (?, ?, ?, ?, 'holder', ?, ?, ?, ?, ?, ?, 'uploaded', ?)""",
                (doc_id, case["id"], account["id"], user["id"], category, safe_name, stored_name, mime, len(content), hashlib.sha256(content).hexdigest(), now_iso),
            )
            expected_amount, expected_date = credit_reference(conn, case["id"], account["id"])
            result = analyze_stored_document(
                path=dest,
                mime_type=mime,
                category=category,
                filename=safe_name,
                expected_amount_paise=expected_amount,
                expected_date=expected_date,
            )
            conn.execute(
                """INSERT INTO document_summaries (document_id, summary, extracted_json, checks_json, missing_json, flags_json, model, injection_detected, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    doc_id, result["summary"], jdump(result["extracted"]), jdump(result["checks"]), jdump(result["missing"]),
                    jdump(result["flags"]), result["model"], 1 if result["injection_detected"] else 0, now_iso,
                ),
            )
            conn.execute("UPDATE documents SET status = 'analyzed' WHERE id = ?", (doc_id,))
            first_response = case["holder_responded_at"] is None
            if first_response:
                conn.execute("UPDATE cases SET holder_responded_at = ?, updated_at = ? WHERE id = ?", (now_iso, now_iso, case["id"]))
            else:
                conn.execute("UPDATE cases SET updated_at = ? WHERE id = ?", (now_iso, case["id"]))
            label = CATEGORY_LABELS[category]
            add_event(
                conn, case_id=case["id"], actor=user, event_type="proof_uploaded",
                body=f"Uploaded {label.lower()}: {safe_name}", metadata={"category": category, "document_id": doc_id},
                holder_visible=True, at=now_iso,
            )
            if first_response:
                add_event(conn, case_id=case["id"], actor=None, event_type="reply_recorded", body="Your reply was recorded. The bank can now review your proof.", holder_visible=True, at=now_iso)
            append_audit(
                conn, case_id=case["id"], actor=user, action="document.uploaded", entity_type="document", entity_id=doc_id,
                metadata={
                    "category": category, "filename": safe_name, "mime_type": mime, "size_bytes": len(content),
                    "sha256": hashlib.sha256(content).hexdigest(), "summary_model": result["model"],
                    "injection_detected": result["injection_detected"], "injection_handled": "evidence_only",
                }, at=now_iso,
            )
            conn.commit()
        except Exception:
            conn.rollback()
            try:
                dest.unlink(missing_ok=True)
            except OSError:
                pass
            raise
        sync_reminders(conn)
        return build_holder_view(conn, user)

    @app.get("/api/documents/{doc_id}/file")
    def document_file(doc_id: str, request: Request, user: dict[str, Any] = Depends(get_current_user), conn: sqlite3.Connection = Depends(get_db)):
        doc = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found.")
        case = get_case(conn, doc["case_id"])
        if not case:
            raise HTTPException(status_code=404, detail="Document not found.")
        if user["role"] == "holder":
            account = get_primary_account(conn, case["id"])
            allowed = bool(account and account["holder_user_id"] == user["id"])
        elif user["role"] in STAFF_ROLES:
            allowed = staff_can_access_case(user, case)
        else:
            allowed = False
        if not allowed:
            raise HTTPException(status_code=404, detail="Document not found.")
        upload_root: Path = request.app.state.upload_dir
        path = (upload_root / doc["stored_name"]).resolve()
        try:
            path.relative_to(upload_root.resolve())
        except ValueError:
            raise HTTPException(status_code=404, detail="Document not found.")
        if not path.is_file():
            raise HTTPException(status_code=404, detail="The stored file is missing.")
        headers = {
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
            "Content-Security-Policy": "default-src 'none'; sandbox",
        }
        return FileResponse(path, media_type=doc["mime_type"], filename=doc["original_name"], content_disposition_type="inline", headers=headers)

    # ------------------------------------------------------------------ staff console
    @app.get("/api/console/cases")
    def console_cases(user: dict[str, Any] = Depends(require_roles(*STAFF_ROLES)), conn: sqlite3.Connection = Depends(get_db)):
        items = staff_case_list(conn, user)
        summary = {
            "all": len(items),
            "needs_review": sum(1 for i in items if i["queue_state"] == "review_proof"),
            "awaiting_approval": sum(1 for i in items if i["queue_state"] == "awaiting_approval"),
            "decided": sum(1 for i in items if i["queue_state"] == "decided"),
            "overdue": sum(1 for i in items if "overdue" in i["flags"] and i["queue_state"] != "resolved"),
            "closed": sum(1 for i in items if i["queue_state"] == "resolved"),
        }
        return {"items": items, "counts": summary, "role": user["role"], "as_of": iso(now_utc())}

    @app.get("/api/console/cases/{case_id}")
    def console_case(case_id: str, user: dict[str, Any] = Depends(require_roles(*STAFF_ROLES)), conn: sqlite3.Connection = Depends(get_db)):
        return build_staff_detail(conn, user, case_id)

    @app.get("/api/console/cases/{case_id}/tracing")
    def console_tracing(case_id: str, user: dict[str, Any] = Depends(require_roles(*STAFF_ROLES)), conn: sqlite3.Connection = Depends(get_db)):
        return build_tracing_view(conn, user, case_id)

    @app.get("/api/console/cases/{case_id}/timeline")
    def console_timeline(case_id: str, user: dict[str, Any] = Depends(require_roles(*STAFF_ROLES)), conn: sqlite3.Connection = Depends(get_db)):
        case = require_staff_case(conn, user, case_id)
        return {"events": event_list(conn, case["id"], limit=200), "case_id": case["id"]}

    @app.post("/api/console/cases/{case_id}/comments", status_code=201)
    def console_comment(case_id: str, payload: CommentIn, user: dict[str, Any] = Depends(require_roles(*STAFF_ROLES)), conn: sqlite3.Connection = Depends(get_db)):
        case = require_staff_case(conn, user, case_id)
        body = " ".join(payload.body.split()).strip()
        if len(body) < 2:
            raise HTTPException(status_code=422, detail="Write a comment before posting.")
        now_iso = iso(now_utc())
        event_id = add_event(conn, case_id=case["id"], actor=user, event_type="comment", body=body, holder_visible=False, at=now_iso)
        conn.execute("UPDATE cases SET updated_at = ? WHERE id = ?", (now_iso, case["id"]))
        append_audit(conn, case_id=case["id"], actor=user, action="comment.added", entity_type="case", entity_id=case["id"], metadata={"event_id": event_id, "preview": body[:90]}, at=now_iso)
        conn.commit()
        return {"event_id": event_id, "events": event_list(conn, case["id"], limit=200)}

    @app.post("/api/console/cases/{case_id}/recommendations", status_code=201)
    def submit_recommendation(case_id: str, payload: RecommendationIn, user: dict[str, Any] = Depends(require_roles("analyst")), conn: sqlite3.Connection = Depends(get_db)):
        case = require_staff_case(conn, user, case_id)
        hold = get_primary_hold(conn, case["id"])
        if not hold or hold["status"] == "released" or int(hold["amount_held_paise"]) <= 0:
            raise HTTPException(status_code=409, detail="There is no active hold to decide.")
        if pending_recommendation(conn, case["id"]):
            raise HTTPException(status_code=409, detail="A recommendation is already waiting for approval.")
        reason = " ".join(payload.reason.split()).strip()
        if len(reason) < 10:
            raise HTTPException(status_code=422, detail="Record a clear reason (at least 10 characters). The account holder will read it.")
        held = int(hold["amount_held_paise"])
        amount: int | None = None
        if payload.outcome == "partial_release":
            if payload.amount_paise is None or payload.amount_paise <= 0:
                raise HTTPException(status_code=422, detail="Enter the amount to release for a partial release.")
            if payload.amount_paise > held:
                raise HTTPException(status_code=422, detail=f"You cannot release more than the amount currently held ({format_inr(held)}).")
            amount = int(payload.amount_paise)
        now_iso = iso(now_utc())
        rec_id = "rec_" + uuid4().hex[:14]
        conn.execute(
            """INSERT INTO recommendations (id, case_id, account_id, hold_id, outcome, amount_paise, reason, reason_hi, reason_mr, recommended_by, recommended_at, status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')""",
            (rec_id, case["id"], hold["account_id"], hold["id"], payload.outcome, amount, reason, _clean_optional(payload.reason_hi), _clean_optional(payload.reason_mr), user["id"], now_iso),
        )
        label = OUTCOME_LABELS[payload.outcome]
        extra = f" for {format_inr(amount)}" if amount else ""
        add_event(conn, case_id=case["id"], actor=user, event_type="recommendation_submitted", body=f"Recommended: {label}{extra}.", metadata={"recommendation_id": rec_id, "outcome": payload.outcome, "amount_paise": amount}, holder_visible=False, at=now_iso)
        conn.execute("UPDATE cases SET updated_at = ? WHERE id = ?", (now_iso, case["id"]))
        append_audit(conn, case_id=case["id"], actor=user, action="recommendation.submitted", entity_type="recommendation", entity_id=rec_id, metadata={"outcome": payload.outcome, "amount_paise": amount, "hold_id": hold["id"], "reason": reason}, at=now_iso)
        conn.commit()
        sync_reminders(conn)
        return build_staff_detail(conn, user, case["id"])

    @app.post("/api/console/recommendations/{rec_id}/withdraw")
    def withdraw_recommendation(rec_id: str, user: dict[str, Any] = Depends(require_roles("analyst")), conn: sqlite3.Connection = Depends(get_db)):
        rec = conn.execute("SELECT * FROM recommendations WHERE id = ?", (rec_id,)).fetchone()
        if not rec:
            raise HTTPException(status_code=404, detail="Recommendation not found.")
        case = require_staff_case(conn, user, rec["case_id"])
        if rec["status"] != "pending":
            raise HTTPException(status_code=409, detail="Only a pending recommendation can be withdrawn.")
        if rec["recommended_by"] != user["id"]:
            raise HTTPException(status_code=403, detail="Only the analyst who submitted it can withdraw it.")
        now_iso = iso(now_utc())
        conn.execute("UPDATE recommendations SET status = 'withdrawn', decided_by = ?, decided_at = ?, decision_note = ? WHERE id = ?", (user["id"], now_iso, "Withdrawn by analyst", rec["id"]))
        add_event(conn, case_id=case["id"], actor=user, event_type="recommendation_withdrawn", body="Withdrew the pending recommendation before approval.", metadata={"recommendation_id": rec_id}, holder_visible=False, at=now_iso)
        code = append_audit(conn, case_id=case["id"], actor=user, action="recommendation.withdrawn", entity_type="recommendation", entity_id=rec_id, metadata={"outcome": rec["outcome"]}, at=now_iso)
        conn.execute("UPDATE cases SET updated_at = ? WHERE id = ?", (now_iso, case["id"]))
        conn.commit()
        sync_reminders(conn)
        return build_staff_detail(conn, user, case["id"])

    @app.post("/api/console/recommendations/{rec_id}/approve")
    def approve_recommendation(rec_id: str, payload: DecisionIn, user: dict[str, Any] = Depends(require_roles("approver")), conn: sqlite3.Connection = Depends(get_db)):
        rec = conn.execute("SELECT * FROM recommendations WHERE id = ?", (rec_id,)).fetchone()
        if not rec:
            raise HTTPException(status_code=404, detail="Recommendation not found.")
        case = require_staff_case(conn, user, rec["case_id"])
        if rec["status"] != "pending":
            raise HTTPException(status_code=409, detail="This recommendation has already been decided.")
        if rec["recommended_by"] == user["id"]:
            raise HTTPException(status_code=403, detail="The person who recommended a decision cannot approve it.")
        hold = get_hold_for_account(conn, rec["account_id"])
        if not hold or hold["id"] != rec["hold_id"]:
            raise HTTPException(status_code=409, detail="The hold for this recommendation no longer exists.")
        held = int(hold["amount_held_paise"])
        outcome = rec["outcome"]
        if held <= 0:
            raise HTTPException(status_code=409, detail="This hold has already been released in full.")
        release = 0
        if outcome == "release":
            release = held
        elif outcome == "partial_release":
            release = int(rec["amount_paise"] or 0)
            if release <= 0 or release > held:
                raise HTTPException(status_code=409, detail=f"The held amount changed. This recommendation is no longer valid for {format_inr(release)}.")
        now_iso = iso(now_utc())
        note = " ".join(payload.note.split()).strip() or None
        outcome_id = "out_" + uuid4().hex[:14]
        conn.execute(
            """INSERT INTO outcomes (id, case_id, account_id, hold_id, outcome, amount_paise, reason, reason_hi, reason_mr, source, recommendation_id,
                   decided_by, decided_by_name, decided_by_role, decided_at, holder_visible)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'bank_decision', ?, ?, ?, 'approver', ?, 1)""",
            (outcome_id, case["id"], hold["account_id"], hold["id"], outcome, release if outcome in ("release", "partial_release") else None,
             rec["reason"], rec["reason_hi"], rec["reason_mr"], rec["id"], user["id"], user["name"], now_iso),
        )
        if release > 0:
            new_held = held - release
            new_released = int(hold["amount_released_paise"]) + release
            new_status = "released" if new_held == 0 else "partially_released"
            conn.execute("UPDATE holds SET amount_held_paise = ?, amount_released_paise = ?, status = ?, updated_at = ? WHERE id = ?", (new_held, new_released, new_status, now_iso, hold["id"]))
        else:
            new_held = held
        if new_held == 0:
            new_case_status = "resolved"
        elif outcome == "escalate":
            new_case_status = "escalated"
        elif case["status"] == "escalated":
            new_case_status = "escalated"
        else:
            new_case_status = "under_review"
        conn.execute("UPDATE cases SET status = ?, updated_at = ? WHERE id = ?", (new_case_status, now_iso, case["id"]))
        conn.execute(
            "UPDATE recommendations SET status = 'approved', decided_by = ?, decided_at = ?, decision_note = ? WHERE id = ?",
            (user["id"], now_iso, note, rec["id"]),
        )
        label = OUTCOME_LABELS[outcome]
        amount_note = f" Amount released: {format_inr(release)}." if release > 0 else ""
        add_event(
            conn, case_id=case["id"], actor=user, event_type="decision",
            body=f"Decision recorded: {label}.{amount_note}", metadata={"outcome": outcome, "amount_paise": release if release > 0 else None, "outcome_id": outcome_id, "recommendation_id": rec["id"]},
            holder_visible=True, at=now_iso,
        )
        append_audit(
            conn, case_id=case["id"], actor=user, action="recommendation.approved", entity_type="recommendation", entity_id=rec["id"],
            metadata={"outcome": outcome, "amount_released_paise": release, "hold_id": hold["id"], "outcome_id": outcome_id, "decision_note": note, "recommended_by": rec["recommended_by"]}, at=now_iso,
        )
        if release > 0:
            append_audit(
                conn, case_id=case["id"], actor=user, action="hold.released" if new_held == 0 else "hold.partially_released", entity_type="hold", entity_id=hold["id"],
                metadata={"amount_released_paise": release, "amount_held_paise": new_held, "outcome_id": outcome_id}, at=now_iso,
            )
        conn.commit()
        sync_reminders(conn)
        return build_staff_detail(conn, user, case["id"])

    @app.post("/api/console/recommendations/{rec_id}/reject")
    def reject_recommendation(rec_id: str, payload: RejectIn, user: dict[str, Any] = Depends(require_roles("approver")), conn: sqlite3.Connection = Depends(get_db)):
        rec = conn.execute("SELECT * FROM recommendations WHERE id = ?", (rec_id,)).fetchone()
        if not rec:
            raise HTTPException(status_code=404, detail="Recommendation not found.")
        case = require_staff_case(conn, user, rec["case_id"])
        if rec["status"] != "pending":
            raise HTTPException(status_code=409, detail="This recommendation has already been decided.")
        if rec["recommended_by"] == user["id"]:
            raise HTTPException(status_code=403, detail="The person who recommended a decision cannot reject it.")
        note = " ".join(payload.note.split()).strip()
        if len(note) < 3:
            raise HTTPException(status_code=422, detail="Explain why the recommendation is being returned.")
        now_iso = iso(now_utc())
        conn.execute("UPDATE recommendations SET status = 'rejected', decided_by = ?, decided_at = ?, decision_note = ? WHERE id = ?", (user["id"], now_iso, note, rec["id"]))
        add_event(conn, case_id=case["id"], actor=user, event_type="recommendation_rejected", body=f"Recommendation returned to analyst: {note}", metadata={"recommendation_id": rec["id"]}, holder_visible=False, at=now_iso)
        conn.execute("UPDATE cases SET updated_at = ? WHERE id = ?", (now_iso, case["id"]))
        append_audit(conn, case_id=case["id"], actor=user, action="recommendation.rejected", entity_type="recommendation", entity_id=rec["id"], metadata={"outcome": rec["outcome"], "note": note}, at=now_iso)
        conn.commit()
        sync_reminders(conn)
        return build_staff_detail(conn, user, case["id"])

    @app.post("/api/console/cases/{case_id}/police-direction")
    def police_direction(case_id: str, payload: PoliceDirectionIn, user: dict[str, Any] = Depends(require_roles("police")), conn: sqlite3.Connection = Depends(get_db)):
        case = require_staff_case(conn, user, case_id)
        hold = get_primary_hold(conn, case["id"])
        if not hold or hold["status"] == "released" or int(hold["amount_held_paise"]) <= 0:
            raise HTTPException(status_code=409, detail="There is no active hold to continue.")
        reason = " ".join(payload.reason.split()).strip()
        if len(reason) < 10:
            raise HTTPException(status_code=422, detail="Record a clear reason (at least 10 characters). The account holder can read it.")
        try:
            until_dt = date_to_end_of_day(payload.continue_until.strip())
        except Exception:
            raise HTTPException(status_code=422, detail="Enter a valid continue-until date (YYYY-MM-DD).")
        now = now_utc()
        policy = get_policy(conn)
        start = parse_iso(case["hold_started_at"]) if case["hold_started_at"] else now
        current_until = parse_iso(case["legal_hold_until"]) if case["legal_hold_until"] else start + timedelta(days=policy["max_hold_days"])
        if until_dt <= now:
            raise HTTPException(status_code=422, detail="The continue-until date must be in the future.")
        if until_dt.date() < current_until.date():
            raise HTTPException(status_code=422, detail=f"A direction to continue cannot end before the current hold date ({current_until.strftime('%d %b %Y')}). Choose that date or later.")
        hard_cap = start + timedelta(days=365)
        if until_dt > hard_cap:
            raise HTTPException(status_code=422, detail="A police direction cannot extend a hold beyond 365 days from when it started.")
        now_iso = iso(now)
        outcome_id = "out_" + uuid4().hex[:14]
        conn.execute("UPDATE cases SET legal_hold_until = ?, updated_at = ? WHERE id = ?", (iso(until_dt), now_iso, case["id"]))
        conn.execute(
            """INSERT INTO outcomes (id, case_id, account_id, hold_id, outcome, amount_paise, reason, reason_hi, reason_mr, source, recommendation_id,
                   decided_by, decided_by_name, decided_by_role, decided_at, holder_visible)
               VALUES (?, ?, ?, ?, 'continue_hold', NULL, ?, ?, ?, 'police_direction', NULL, ?, ?, 'police', ?, 1)""",
            (outcome_id, case["id"], hold["account_id"], hold["id"], reason, _clean_optional(payload.reason_hi), _clean_optional(payload.reason_mr), user["id"], user["name"], now_iso),
        )
        add_event(
            conn, case_id=case["id"], actor=user, event_type="police_direction",
            body=f"Police directed that the hold continue until {until_dt.strftime('%d %b %Y')}.", metadata={"outcome": "continue_hold", "outcome_id": outcome_id, "continue_until": iso(until_dt)},
            holder_visible=True, at=now_iso,
        )
        append_audit(conn, case_id=case["id"], actor=user, action="police.direction", entity_type="outcome", entity_id=outcome_id, metadata={"outcome": "continue_hold", "continue_until": iso(until_dt), "previous_hold_until": case["legal_hold_until"], "reason": reason}, at=now_iso)
        conn.commit()
        sync_reminders(conn)
        return build_staff_detail(conn, user, case["id"])

    # ------------------------------------------------------------------ settings
    @app.get("/api/settings/deadlines")
    def get_deadline_settings(user: dict[str, Any] = Depends(require_roles(*BANK_ROLES)), conn: sqlite3.Connection = Depends(get_db)):
        policy = get_policy(conn)
        return {"policy": policy, "defaults": DEFAULT_POLICY, "can_edit": user["role"] == "approver", "updated_at": conn.execute("SELECT updated_at FROM deadline_policy WHERE id = 1").fetchone()["updated_at"]}

    @app.put("/api/settings/deadlines")
    def update_deadline_settings(payload: PolicyIn, user: dict[str, Any] = Depends(require_roles("approver")), conn: sqlite3.Connection = Depends(get_db)):
        values = payload.model_dump()
        if values["decision_no_response_days"] < values["response_days"]:
            raise HTTPException(status_code=422, detail="Decision without reply cannot fall before the reply deadline.")
        if values["max_hold_days"] < values["decision_no_response_days"]:
            raise HTTPException(status_code=422, detail="Maximum hold cannot be shorter than the no-reply decision deadline.")
        if values["decision_after_response_days"] > values["max_hold_days"]:
            raise HTTPException(status_code=422, detail="Days to decide after a reply cannot exceed the maximum hold period.")
        before = get_policy(conn)
        now_iso = iso(now_utc())
        conn.execute(
            """UPDATE deadline_policy SET response_days = ?, decision_after_response_days = ?, decision_no_response_days = ?, max_hold_days = ?, updated_at = ?, updated_by = ? WHERE id = 1""",
            (values["response_days"], values["decision_after_response_days"], values["decision_no_response_days"], values["max_hold_days"], now_iso, user["id"]),
        )
        append_audit(conn, case_id=None, actor=user, action="policy.updated", entity_type="deadline_policy", entity_id="1", metadata={"before": before, "after": values}, at=now_iso)
        conn.commit()
        sync_reminders(conn)
        return {"policy": get_policy(conn), "defaults": DEFAULT_POLICY, "can_edit": True, "updated_at": now_iso}

    # ------------------------------------------------------------------ notifications
    @app.get("/api/notifications")
    def notifications(user: dict[str, Any] = Depends(get_current_user), conn: sqlite3.Connection = Depends(get_db)):
        return list_notifications(conn, user)

    @app.post("/api/notifications/{reminder_id}/read")
    def notification_read(reminder_id: str, user: dict[str, Any] = Depends(get_current_user), conn: sqlite3.Connection = Depends(get_db)):
        mark_read(conn, user, reminder_id)
        return list_notifications(conn, user)

    @app.post("/api/notifications/read-all")
    def notifications_read_all(user: dict[str, Any] = Depends(get_current_user), conn: sqlite3.Connection = Depends(get_db)):
        mark_read(conn, user, None)
        return list_notifications(conn, user)

    @app.get("/api/console/audit")
    def console_audit(case_id: str | None = None, user: dict[str, Any] = Depends(require_roles(*STAFF_ROLES)), conn: sqlite3.Connection = Depends(get_db)):
        return build_audit_view(conn, user, case_id)

    # ------------------------------------------------------------------ static frontend (single-server mode)
    if serve_frontend and FRONTEND_DIST.is_dir():
        assets_dir = FRONTEND_DIST / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def spa(full_path: str):
            if full_path.startswith("api/") or full_path == "api":
                raise HTTPException(status_code=404, detail="Not found.")
            target = FRONTEND_DIST / full_path
            if full_path and target.is_file():
                try:
                    target.resolve().relative_to(FRONTEND_DIST.resolve())
                except ValueError:
                    raise HTTPException(status_code=404, detail="Not found.")
                return FileResponse(target)
            index = FRONTEND_DIST / "index.html"
            if index.is_file():
                return FileResponse(index)
            raise HTTPException(status_code=404, detail="Frontend build not found.")

    return app


def _public_user(user: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": user["id"],
        "name": user["name"],
        "initials": user["initials"],
        "role": user["role"],
        "title": user["title"],
        "organisation": user["organisation"],
        "email": user["email"],
        "account_id": user["account_id"],
    }


def _clean_optional(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = " ".join(value.split()).strip()
    return cleaned or None


app = create_app()
