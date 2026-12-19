from datetime import datetime, timezone
import uuid

from app.core.migrations import run_schema_migrations
from app.core.security import hash_password
from app.models.admin import AdminUser
from tests.helpers import valid_candidate_payload


def test_rbac_permissions_matrix(client, admin_headers, sample_pdf_bytes, mock_sheets_success):
    # Owner creates one MANAGER_ADMIN and one STAFF with separate credentials
    mgr_resp = client.post(
        "/api/admin/create",
        headers=admin_headers,
        json={
            "username": "mgr_priya",
            "email": "mgr.priya@pharmatalent.com",
            "password": "ManagerPass123",
            "full_name": "Priya Manager",
            "role": "MANAGER_ADMIN",
        },
    )
    assert mgr_resp.status_code == 201
    assert mgr_resp.json()["role"] == "MANAGER_ADMIN"

    staff_resp = client.post(
        "/api/admin/create",
        headers=admin_headers,
        json={
            "username": "staff_arjun",
            "email": "staff.arjun@pharmatalent.com",
            "password": "StaffPass123",
            "full_name": "Arjun Staff",
            "role": "STAFF",
        },
    )
    assert staff_resp.status_code == 201
    staff_id = staff_resp.json()["id"]
    assert staff_resp.json()["role"] == "STAFF"

    # Register a candidate so we can test candidate permissions per role
    cand_resp = client.post(
        "/api/candidates/register",
        data=valid_candidate_payload(
            mobile_number="9876543255",
            email="cand.rbac@example.com",
        ),
        files={"resume": ("cand.pdf", sample_pdf_bytes, "application/pdf")},
    )
    assert cand_resp.status_code == 201
    cand_id = cand_resp.json()["candidate"]["id"]

    # Login as MANAGER_ADMIN
    mgr_login = client.post(
        "/api/auth/login",
        json={"username": "mgr_priya", "password": "ManagerPass123"},
    )
    assert mgr_login.status_code == 200
    mgr_headers = {"Authorization": f"Bearer {mgr_login.json()['access_token']}"}

    # Login as STAFF
    staff_login = client.post(
        "/api/auth/login",
        json={"username": "staff_arjun", "password": "StaffPass123"},
    )
    assert staff_login.status_code == 200
    staff_headers = {"Authorization": f"Bearer {staff_login.json()['access_token']}"}

    # MANAGER_ADMIN & STAFF cannot access Owner-only endpoints (403)
    for forbidden_headers in (mgr_headers, staff_headers):
        assert client.get("/api/admin/users", headers=forbidden_headers).status_code == 403
        assert (
            client.post(
                "/api/admin/create",
                headers=forbidden_headers,
                json={
                    "username": "rogue_user",
                    "email": "rogue@pharmatalent.com",
                    "password": "Password123",
                    "role": "STAFF",
                },
            ).status_code
            == 403
        )
        assert (
            client.put(
                f"/api/admin/users/{staff_id}",
                headers=forbidden_headers,
                json={"is_active": False},
            ).status_code
            == 403
        )
        assert client.delete(f"/api/admin/users/{staff_id}", headers=forbidden_headers).status_code == 403
        assert (
            client.post(
                f"/api/admin/users/{staff_id}/revoke-session",
                headers=forbidden_headers,
            ).status_code
            == 403
        )
        assert client.get("/api/admin/security-settings", headers=forbidden_headers).status_code == 403
        assert (
            client.put(
                "/api/admin/security-settings",
                headers=forbidden_headers,
                json={"owner_mfa_enabled": False},
            ).status_code
            == 403
        )
        assert client.get("/api/admin/activity-logs", headers=forbidden_headers).status_code == 403

    # STAFF can view candidates, download resume, and update application status
    assert client.get("/api/admin/candidates", headers=staff_headers).status_code == 200
    assert client.get(f"/api/admin/candidates/{cand_id}", headers=staff_headers).status_code == 200
    assert client.get(f"/api/admin/candidates/{cand_id}/resume", headers=staff_headers).status_code == 200
    status_upd = client.patch(
        f"/api/admin/candidates/{cand_id}/status",
        headers=staff_headers,
        json={"application_status": "Screening", "recruiter_notes": "Initial call done"},
    )
    assert status_upd.status_code == 200
    assert status_upd.json()["application_status"] == "Screening"

    # STAFF cannot delete candidates, export bulk files, or edit full candidate records
    assert client.delete(f"/api/admin/candidates/{cand_id}", headers=staff_headers).status_code == 403
    assert client.get("/api/admin/candidates/export?format=csv", headers=staff_headers).status_code == 403
    assert (
        client.put(
            f"/api/admin/candidates/{cand_id}",
            headers=staff_headers,
            json={"expected_salary": "9.0 LPA"},
        ).status_code
        == 403
    )

    # MANAGER_ADMIN can update candidate status, edit candidate, export, and delete
    mgr_status = client.patch(
        f"/api/admin/candidates/{cand_id}/status",
        headers=mgr_headers,
        json={"application_status": "Shortlisted"},
    )
    assert mgr_status.status_code == 200
    assert client.get("/api/admin/candidates/export?format=csv", headers=mgr_headers).status_code == 200
    assert client.delete(f"/api/admin/candidates/{cand_id}", headers=mgr_headers).status_code == 204


def test_owner_role_changes_session_revocation_and_activity_logs(client, admin_headers):
    # Create staff account
    staff = client.post(
        "/api/admin/create",
        headers=admin_headers,
        json={
            "username": "emp_neha",
            "email": "neha@pharmatalent.com",
            "password": "Password123",
            "full_name": "Neha",
            "role": "STAFF",
        },
    ).json()
    staff_id = staff["id"]

    # Neha logs in
    neha_login = client.post(
        "/api/auth/login",
        json={"username": "emp_neha", "password": "Password123"},
    )
    assert neha_login.status_code == 200
    neha_headers = {"Authorization": f"Bearer {neha_login.json()['access_token']}"}
    assert client.get("/api/admin/profile", headers=neha_headers).status_code == 200

    # Owner revokes Neha's session
    rev = client.post(f"/api/admin/users/{staff_id}/revoke-session", headers=admin_headers)
    assert rev.status_code == 200
    assert client.get("/api/admin/profile", headers=neha_headers).status_code == 401

    # Owner promotes Neha from STAFF -> MANAGER_ADMIN
    role_upd = client.put(
        f"/api/admin/users/{staff_id}",
        headers=admin_headers,
        json={"role": "MANAGER_ADMIN"},
    )
    assert role_upd.status_code == 200
    assert role_upd.json()["role"] == "MANAGER_ADMIN"

    # Owner cannot be promoted/demoted or deactivated
    owner_me = client.get("/api/admin/profile", headers=admin_headers).json()
    assert (
        client.put(
            f"/api/admin/users/{owner_me['id']}",
            headers=admin_headers,
            json={"is_active": False},
        ).status_code
        == 400
    )

    # Owner views activity logs recording creation, revocation, and role change
    logs_resp = client.get("/api/admin/activity-logs", headers=admin_headers)
    assert logs_resp.status_code == 200
    actions = {item["action"] for item in logs_resp.json()["items"]}
    assert {"CREATE_ADMIN", "REVOKE_SESSION", "CHANGE_ROLE"}.issubset(actions)


def test_owner_single_session_and_optional_email_mfa(client, admin_headers):
    # 1. Verify single-session lock prevents concurrent Owner sharing
    session1_headers = admin_headers
    assert client.get("/api/admin/profile", headers=session1_headers).status_code == 200

    # Second login as Owner invalidates session 1
    login2 = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "TestAdmin@123"},
    )
    assert login2.status_code == 200
    session2_headers = {"Authorization": f"Bearer {login2.json()['access_token']}"}
    assert client.get("/api/admin/profile", headers=session2_headers).status_code == 200
    assert client.get("/api/admin/profile", headers=session1_headers).status_code == 401

    # 2. Owner enables Email MFA in Security Settings
    sec_upd = client.put(
        "/api/admin/security-settings",
        headers=session2_headers,
        json={"owner_mfa_enabled": True, "session_expire_minutes": 120},
    )
    assert sec_upd.status_code == 200
    assert sec_upd.json()["owner_mfa_enabled"] is True

    # Next Owner login triggers Email MFA challenge
    mfa_login = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "TestAdmin@123"},
    )
    assert mfa_login.status_code == 200
    body = mfa_login.json()
    assert body["mfa_required"] is True
    assert body["access_token"] is None
    challenge_token = body["mfa_challenge_token"]
    otp_code = body["dev_mfa_code"]
    assert len(otp_code) == 6

    # Wrong OTP fails
    bad_mfa = client.post(
        "/api/auth/verify-mfa",
        json={"challenge_token": challenge_token, "otp_code": "000000" if otp_code != "000000" else "999999"},
    )
    assert bad_mfa.status_code == 401

    # Correct OTP succeeds and issues JWT
    ok_mfa = client.post(
        "/api/auth/verify-mfa",
        json={"challenge_token": challenge_token, "otp_code": otp_code},
    )
    assert ok_mfa.status_code == 200
    assert ok_mfa.json()["mfa_required"] is False
    mfa_headers = {"Authorization": f"Bearer {ok_mfa.json()['access_token']}"}
    assert client.get("/api/admin/security-settings", headers=mfa_headers).status_code == 200

    # Same MFA challenge cannot be reused
    reuse = client.post(
        "/api/auth/verify-mfa",
        json={"challenge_token": challenge_token, "otp_code": otp_code},
    )
    assert reuse.status_code == 400


def test_safe_legacy_role_migration_promotes_only_trusted_owner(db_session):
    # Clear and seed legacy 'admin' rows mimicking pre-RBAC database
    db_session.query(AdminUser).delete()
    db_session.commit()

    trusted = AdminUser(
        id=uuid.uuid4(),
        username="admin",
        email="admin@pharmatalent.com",
        hashed_password=hash_password("TestAdmin@123"),
        full_name="Trusted Owner",
        role="admin",
        is_active=True,
        created_at=datetime(2026, 12, 1, tzinfo=timezone.utc),
    )
    shared = AdminUser(
        id=uuid.uuid4(),
        username="shared_helper",
        email="helper@pharmatalent.com",
        hashed_password=hash_password("HelperPass123"),
        full_name="Shared Helper",
        role="admin",
        is_active=True,
        created_at=datetime(2026, 12, 2, tzinfo=timezone.utc),
    )
    db_session.add_all([trusted, shared])
    db_session.commit()

    run_schema_migrations(db_session.get_bind())

    db_session.expire_all()
    migrated_trusted = db_session.query(AdminUser).filter(AdminUser.username == "admin").first()
    migrated_shared = db_session.query(AdminUser).filter(AdminUser.username == "shared_helper").first()
    assert migrated_trusted.role == "OWNER"
    assert migrated_shared.role == "MANAGER_ADMIN"
