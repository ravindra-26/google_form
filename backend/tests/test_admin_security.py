from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlparse

import bcrypt

from app.core.security import create_access_token, hash_reset_token, verify_password
from app.models.admin import AdminUser
from app.models.password_reset import PasswordResetToken


def test_argon2_hashing_and_legacy_bcrypt_upgrade(client, db_session):
    admin = db_session.query(AdminUser).filter(AdminUser.username == "admin").first()
    assert admin.hashed_password.startswith("$argon2")

    # Verify a legacy bcrypt hash logs in and auto-upgrades to Argon2
    legacy_hash = bcrypt.hashpw(b"LegacyPass1", bcrypt.gensalt()).decode("utf-8")
    legacy_admin = AdminUser(
        username="legacyadmin",
        email="legacy@pharmatalent.com",
        hashed_password=legacy_hash,
        full_name="Legacy Admin",
        role="MANAGER_ADMIN",
        is_active=True,
    )
    db_session.add(legacy_admin)
    db_session.commit()

    resp = client.post(
        "/api/auth/login",
        json={"username": "legacyadmin", "password": "LegacyPass1"},
    )
    assert resp.status_code == 200

    db_session.expire_all()
    upgraded = db_session.query(AdminUser).filter(AdminUser.username == "legacyadmin").first()
    assert upgraded.hashed_password.startswith("$argon2")
    assert verify_password("LegacyPass1", upgraded.hashed_password)


def test_admin_profile_view_and_update_with_duplicate_prevention(client, admin_headers):
    # Create second admin so we can test duplicate email/username checks
    create_resp = client.post(
        "/api/admin/create",
        headers=admin_headers,
        json={
            "username": "recruiter_admin",
            "email": "recruiter@pharmatalent.com",
            "password": "Password123",
            "full_name": "Recruiter Admin",
        },
    )
    assert create_resp.status_code == 201

    profile = client.get("/api/admin/profile", headers=admin_headers)
    assert profile.status_code == 200
    assert profile.json()["username"] == "admin"
    assert profile.json()["email"] == "admin@pharmatalent.com"

    # Duplicate email rejected
    dup_email = client.put(
        "/api/admin/profile",
        headers=admin_headers,
        json={
            "username": "admin",
            "email": "recruiter@pharmatalent.com",
            "full_name": "Test Admin",
        },
    )
    assert dup_email.status_code == 409

    # Duplicate username rejected
    dup_user = client.put(
        "/api/admin/profile",
        headers=admin_headers,
        json={
            "username": "recruiter_admin",
            "email": "admin@pharmatalent.com",
            "full_name": "Test Admin",
        },
    )
    assert dup_user.status_code == 409

    # Valid update succeeds
    updated = client.put(
        "/api/admin/profile",
        headers=admin_headers,
        json={
            "username": "chief_admin",
            "email": "chief@pharmatalent.com",
            "full_name": "Chief Admin",
        },
    )
    assert updated.status_code == 200
    assert updated.json()["username"] == "chief_admin"
    assert updated.json()["email"] == "chief@pharmatalent.com"


def test_change_password_and_session_revocation(client, admin_headers):
    # Wrong current password rejected
    wrong = client.post(
        "/api/admin/change-password",
        headers=admin_headers,
        json={
            "current_password": "WrongPassword1",
            "new_password": "NewPassword123",
            "confirm_new_password": "NewPassword123",
        },
    )
    assert wrong.status_code == 400

    # Password mismatch rejected
    mismatch = client.post(
        "/api/admin/change-password",
        headers=admin_headers,
        json={
            "current_password": "TestAdmin@123",
            "new_password": "NewPassword123",
            "confirm_new_password": "DifferentPassword123",
        },
    )
    assert mismatch.status_code == 422

    # Valid change succeeds and issues a new token while revoking the old token
    ok = client.post(
        "/api/admin/change-password",
        headers=admin_headers,
        json={
            "current_password": "TestAdmin@123",
            "new_password": "NewPassword123",
            "confirm_new_password": "NewPassword123",
        },
    )
    assert ok.status_code == 200
    new_token = ok.json()["access_token"]

    # Old token is now revoked
    old_check = client.get("/api/admin/profile", headers=admin_headers)
    assert old_check.status_code == 401

    # New token works
    new_check = client.get(
        "/api/admin/profile",
        headers={"Authorization": f"Bearer {new_token}"},
    )
    assert new_check.status_code == 200

    # Old password fails login, new password succeeds
    assert (
        client.post(
            "/api/auth/login",
            json={"username": "admin", "password": "TestAdmin@123"},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/auth/login",
            json={"username": "admin", "password": "NewPassword123"},
        ).status_code
        == 200
    )


def test_forgot_and_reset_password_single_use_and_expiry(client, admin_headers, db_session):
    # Request password reset for existing admin email
    forgot_resp = client.post(
        "/api/auth/forgot-password",
        json={"email": "admin@pharmatalent.com"},
    )
    assert forgot_resp.status_code == 200
    dev_url = forgot_resp.json()["dev_reset_url"]
    assert dev_url is not None

    raw_token = parse_qs(urlparse(dev_url).query)["token"][0]

    # Reset password succeeds
    reset_resp = client.post(
        "/api/auth/reset-password",
        json={
            "token": raw_token,
            "new_password": "ResetPass2026",
            "confirm_new_password": "ResetPass2026",
        },
    )
    assert reset_resp.status_code == 200

    # Existing JWT obtained prior to reset is revoked
    assert client.get("/api/admin/profile", headers=admin_headers).status_code == 401

    # Reusing the same reset token fails (single-use)
    reuse_resp = client.post(
        "/api/auth/reset-password",
        json={
            "token": raw_token,
            "new_password": "AnotherPass2026",
            "confirm_new_password": "AnotherPass2026",
        },
    )
    assert reuse_resp.status_code == 400

    # Login with new password works
    login_resp = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "ResetPass2026"},
    )
    assert login_resp.status_code == 200

    # Expired token fails
    admin = db_session.query(AdminUser).filter(AdminUser.username == "admin").first()
    expired_raw = "expired_token_value_for_testing_1234567890"
    db_session.add(
        PasswordResetToken(
            admin_id=admin.id,
            token_hash=hash_reset_token(expired_raw),
            expires_at=datetime.now(timezone.utc) - timedelta(minutes=5),
        )
    )
    db_session.commit()

    expired_resp = client.post(
        "/api/auth/reset-password",
        json={
            "token": expired_raw,
            "new_password": "ValidPass2026",
            "confirm_new_password": "ValidPass2026",
        },
    )
    assert expired_resp.status_code == 400
    assert "expired" in expired_resp.json()["detail"].lower()


def test_admin_user_management_and_role_authorization(client, admin_headers, db_session):
    # Unauthenticated requests blocked
    assert client.get("/api/admin/users").status_code == 401
    assert (
        client.post(
            "/api/admin/create",
            json={
                "username": "unauth",
                "email": "unauth@pharmatalent.com",
                "password": "Password123",
            },
        ).status_code
        == 401
    )

    # Create a new admin account
    created = client.post(
        "/api/admin/create",
        headers=admin_headers,
        json={
            "username": "hr_lead",
            "email": "hrlead@pharmatalent.com",
            "password": "HrPassword123",
            "full_name": "HR Lead",
        },
    )
    assert created.status_code == 201
    hr_id = created.json()["id"]

    # List admins
    users = client.get("/api/admin/users", headers=admin_headers)
    assert users.status_code == 200
    assert len(users.json()) == 2

    # Log in as newly created admin
    hr_login = client.post(
        "/api/auth/login",
        json={"username": "hr_lead", "password": "HrPassword123"},
    )
    assert hr_login.status_code == 200
    hr_headers = {"Authorization": f"Bearer {hr_login.json()['access_token']}"}

    # Deactivate hr_lead -> revokes hr_lead's token and blocks login
    deactivated = client.put(
        f"/api/admin/users/{hr_id}",
        headers=admin_headers,
        json={"is_active": False},
    )
    assert deactivated.status_code == 200
    assert deactivated.json()["is_active"] is False
    assert client.get("/api/admin/profile", headers=hr_headers).status_code == 401
    assert (
        client.post(
            "/api/auth/login",
            json={"username": "hr_lead", "password": "HrPassword123"},
        ).status_code
        == 403
    )

    # Reactivate and update email/username
    reactivated = client.put(
        f"/api/admin/users/{hr_id}",
        headers=admin_headers,
        json={"is_active": True, "username": "hr_manager", "email": "hrmgr@pharmatalent.com"},
    )
    assert reactivated.status_code == 200
    assert reactivated.json()["username"] == "hr_manager"

    # Self-deletion and self-deactivation blocked
    me_id = client.get("/api/admin/profile", headers=admin_headers).json()["id"]
    assert client.delete(f"/api/admin/users/{me_id}", headers=admin_headers).status_code == 400
    assert (
        client.put(
            f"/api/admin/users/{me_id}",
            headers=admin_headers,
            json={"is_active": False},
        ).status_code
        == 400
    )

    # Delete secondary admin succeeds
    deleted = client.delete(f"/api/admin/users/{hr_id}", headers=admin_headers)
    assert deleted.status_code == 200

    # Non-admin role gets 403
    non_admin = AdminUser(
        username="viewer",
        email="viewer@pharmatalent.com",
        hashed_password="$argon2id$v=19$m=65536,t=3,p=4$dummy$dummy",
        full_name="Viewer",
        role="viewer",
        is_active=True,
        token_version=1,
    )
    db_session.add(non_admin)
    db_session.commit()
    db_session.refresh(non_admin)
    viewer_token = create_access_token(
        subject=str(non_admin.id),
        extra_claims={"role": "viewer", "tv": 1},
    )

    assert (
        client.get(
            "/api/admin/users",
            headers={"Authorization": f"Bearer {viewer_token}"},
        ).status_code
        == 403
    )

    # Alias routes without /api prefix also work
    assert client.get("/admin/profile", headers=admin_headers).status_code == 200
