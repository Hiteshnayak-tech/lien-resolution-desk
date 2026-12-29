from __future__ import annotations

from app.db import verify_audit_chain
from conftest import db_connect


def test_protected_endpoints_require_a_bearer_token(client):
    for method, url in [
        ("get", "/api/holder/case"),
        ("get", "/api/console/cases"),
        ("get", "/api/console/audit"),
        ("get", "/api/notifications"),
        ("get", "/api/settings/deadlines"),
    ]:
        r = getattr(client, method)(url)
        assert r.status_code == 401, (url, r.status_code)
    r = client.get("/api/holder/case", headers={"Authorization": "Bearer not-a-real-token"})
    assert r.status_code == 401


def test_personas_cover_all_roles_and_login_issues_a_real_session(client):
    personas = client.get("/api/auth/personas").json()["personas"]
    assert {p["role"] for p in personas} == {"holder", "analyst", "approver", "police"}
    r = client.post("/api/auth/demo-login", json={"user_id": "u_rohan"})
    assert r.status_code == 200
    body = r.json()
    assert body["user"]["role"] == "holder"
    assert "email" in body["user"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {body['token']}"})
    assert me.status_code == 200 and me.json()["user"]["name"] == "Rohan Kulkarni"
    logout = client.post("/api/auth/logout", headers={"Authorization": f"Bearer {body['token']}"})
    assert logout.status_code == 200
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {body['token']}"}).status_code == 401
    assert client.post("/api/auth/demo-login", json={"user_id": "nobody"}).status_code == 404


def test_holder_sees_only_own_hold_case_and_documents(client, headers):
    r = client.get("/api/holder/case", headers=headers("u_rohan"))
    assert r.status_code == 200
    raw = r.text
    view = r.json()
    assert view["case"]["case_number"] == "CASE-2026-0142"
    assert view["hold"]["amount_held_paise"] == 18_500_000
    assert view["hold"]["usable_balance_paise"] == 6_245_000
    assert view["hold"]["total_balance_paise"] == 24_745_000
    assert view["account"]["name"] == "Rohan Kulkarni · Kulkarni Electricals"
    # Never leak other customers or internal investigation fields.
    for secret in ("Ananya", "Imran", "Farhan", "Sneha", "FinEdge", "QuickRefund", "SwiftPay", "CASE-2026-0138", "CASE-2026-0145", "recommendations", "audit", "packets"):
        assert secret not in raw, secret
    assert "document_summaries" not in raw

    ananya = client.get("/api/holder/case", headers=headers("u_ananya")).json()
    assert ananya["case"]["case_number"] == "CASE-2026-0138"
    assert ananya["hold"]["amount_held_paise"] == 4_250_000
    assert "Rohan" not in client.get("/api/holder/case", headers=headers("u_ananya")).text


def test_holder_is_blocked_from_staff_and_other_holders_resources(client, headers):
    rohan = headers("u_rohan")
    assert client.get("/api/console/cases", headers=rohan).status_code == 403
    assert client.get("/api/console/cases/case_0138", headers=rohan).status_code == 403
    assert client.get("/api/console/cases/case_0142/tracing", headers=rohan).status_code == 403
    assert client.get("/api/console/cases/case_0142/timeline", headers=rohan).status_code == 403
    assert client.get("/api/console/audit", headers=rohan).status_code == 403
    assert client.post("/api/console/cases/case_0142/comments", json={"body": "hello"}, headers=rohan).status_code == 403
    assert client.post("/api/console/cases/case_0142/recommendations", json={"outcome": "release", "reason": "Please release this hold."}, headers=rohan).status_code == 403
    assert client.get("/api/settings/deadlines", headers=rohan).status_code == 403

    # Document belonging to another holder's resolved case.
    staff = headers("u_aditi")
    docs = client.get("/api/console/cases/case_0121", headers=staff).json()["documents"]
    doc_id = docs[0]["id"]
    assert client.get(f"/api/documents/{doc_id}/file", headers=rohan).status_code == 404
    assert client.get(f"/api/documents/{doc_id}/file", headers=headers("u_ananya")).status_code == 404
    ok = client.get(f"/api/documents/{doc_id}/file", headers=staff)
    assert ok.status_code == 200
    assert ok.headers["x-content-type-options"] == "nosniff"
    assert "no-store" in ok.headers["cache-control"]
    assert "sandbox" in ok.headers["content-security-policy"]
    assert ok.content.startswith(b"%PDF-")
    # The holder who owns it can fetch it.
    assert client.get(f"/api/documents/{doc_id}/file", headers=headers("u_imran")).status_code == 200


def test_staff_document_access_is_scoped_to_their_own_files_and_private_storage(client, headers, app):
    docs = client.get("/api/console/cases/case_0142", headers=headers("u_aditi")).json()["documents"]
    doc = docs[0]
    # Own holder works; another holder does not.
    assert client.get(f"/api/documents/{doc['id']}/file", headers=headers("u_rohan")).status_code == 200
    assert client.get(f"/api/documents/{doc['id']}/file", headers=headers("u_ananya")).status_code == 404
    # Uploads are stored under a random name, never the user-provided filename.
    stored = [p for p in (app.state.upload_dir).iterdir()]
    assert stored and all(p.name != "Invoice-KE-2026-1187.pdf" for p in stored)
    # No static uploads URL exists.
    assert client.get(f"/uploads/{stored[0].name}").status_code == 404


def test_police_sees_only_shared_cases_and_audit_scope_follows(client, headers):
    kavita = headers("u_kavita")
    cases = client.get("/api/console/cases", headers=kavita).json()["items"]
    assert {c["case_id"] if "case_id" in c else c["id"] for c in cases} == {"case_0142", "case_0139", "case_0121"}
    assert client.get("/api/console/cases/case_0138", headers=kavita).status_code == 404
    assert client.get("/api/console/cases/case_0145", headers=kavita).status_code == 404
    assert client.get("/api/console/cases/case_0142/tracing", headers=kavita).status_code == 200
    assert client.get("/api/console/audit?case_id=case_0138", headers=kavita).status_code == 404
    audit = client.get("/api/console/audit", headers=kavita).json()
    assert audit["chain_valid"] is True
    for entry in audit["entries"]:
        assert entry["case_id"] in {None, "case_0142", "case_0139", "case_0121"}
    # Bank staff see all cases at the bank.
    aditi_cases = client.get("/api/console/cases", headers=headers("u_aditi")).json()["items"]
    assert len(aditi_cases) == 5
    # Police cannot act as bank staff.
    assert client.post("/api/console/cases/case_0142/recommendations", json={"outcome": "release", "reason": "Enough evidence to release now."}, headers=kavita).status_code == 403
    assert client.get("/api/settings/deadlines", headers=kavita).status_code == 403


def test_audit_log_is_append_only_and_hash_chained(client, headers, app):
    assert verify_audit_chain(db_connect(app)) is True
    audit = client.get("/api/console/audit", headers=headers("u_vikram")).json()
    assert audit["chain_valid"] is True and audit["read_only"] is True
    assert len(audit["entries"]) > 5
    first, second = audit["entries"][0], audit["entries"][1]
    assert first["prev_hash"] == second["entry_hash"]

    conn = db_connect(app)
    try:
        try:
            conn.execute("UPDATE audit_logs SET action = 'tampered' WHERE id = 1")
            raise AssertionError("UPDATE should have been rejected by the trigger")
        except Exception as exc:  # sqlite3.IntegrityError / OperationalError
            assert "append-only" in str(exc)
        try:
            conn.execute("DELETE FROM audit_logs WHERE id = 1")
            raise AssertionError("DELETE should have been rejected by the trigger")
        except Exception as exc:
            assert "append-only" in str(exc)
    finally:
        conn.close()
    # There is no API method to mutate or delete audit entries.
    assert client.delete("/api/console/audit", headers=headers("u_vikram")).status_code == 405
    assert client.post("/api/console/audit", json={}, headers=headers("u_vikram")).status_code == 405
    assert verify_audit_chain(db_connect(app)) is True
