import io
import json

from openpyxl import load_workbook

from tests.helpers import sample_employment_payload, valid_candidate_payload


def test_admin_auth_required(client):
    assert client.get("/api/admin/candidates").status_code == 401
    assert client.get("/api/admin/stats").status_code == 401


def test_admin_login_and_profile(client, admin_headers):
    me = client.get("/api/auth/me", headers=admin_headers)
    assert me.status_code == 200
    assert me.json()["username"] == "admin"

    bad = client.post("/api/auth/login", json={"username": "admin", "password": "wrong"})
    assert bad.status_code == 401


def test_admin_crud_filters_download_and_export(client, admin_headers, sample_pdf_bytes, mock_sheets_success):
    # Register two distinct candidates
    c1 = valid_candidate_payload(
        full_name="Priya Nair",
        mobile_number="9876543211",
        email="priya@example.com",
        qualification="B.Sc",
        passed_out_year="2024",
        experience_level="Fresher",
        total_experience="0 Years",
        interested_job_role="Quality Assurance (QA)",
        preferred_job_location="Bengaluru",
    )
    c2 = valid_candidate_payload(
        full_name="Rohan Verma",
        mobile_number="9123456789",
        email="rohan@example.com",
        qualification="M.Pharm",
        passed_out_year="2023",
        experience_level="Experienced",
        total_experience="2 Years",
        interested_job_role="Regulatory Affairs",
        preferred_job_location="Hyderabad",
        previous_employments=json.dumps([sample_employment_payload(company_name="Sun Pharma")]),
    )

    r1 = client.post(
        "/api/candidates/register",
        data=c1,
        files={"resume": ("priya.pdf", sample_pdf_bytes, "application/pdf")},
    )
    r2 = client.post(
        "/api/candidates/register",
        data=c2,
        files={"resume": ("rohan.pdf", sample_pdf_bytes, "application/pdf")},
    )
    assert r1.status_code == 201
    assert r2.status_code == 201
    priya_id = r1.json()["candidate"]["id"]
    rohan_id = r2.json()["candidate"]["id"]

    # Verify Rohan's previous employment shows in admin detail
    rohan_detail = client.get(f"/api/admin/candidates/{rohan_id}", headers=admin_headers)
    assert rohan_detail.status_code == 200
    assert len(rohan_detail.json()["previous_employments"]) == 1
    assert rohan_detail.json()["previous_employments"][0]["company_name"] == "Sun Pharma"

    # Update Rohan's previous employment records
    rohan_upd = client.put(
        f"/api/admin/candidates/{rohan_id}",
        headers=admin_headers,
        json={
            "previous_employments": [
                sample_employment_payload(company_name="Sun Pharma Updated"),
                sample_employment_payload(
                    company_name="Biocon Ltd",
                    date_of_joining="2024-07-01",
                    relieving_date="2025-12-31",
                ),
            ]
        },
    )
    assert rohan_upd.status_code == 200
    assert len(rohan_upd.json()["previous_employments"]) == 2

    # Stats
    stats = client.get("/api/admin/stats", headers=admin_headers).json()
    assert stats["total_candidates"] == 2
    assert stats["fresher_count"] == 1
    assert stats["experienced_count"] == 1

    # Search by mobile
    search_resp = client.get("/api/admin/candidates?search=912345", headers=admin_headers)
    assert search_resp.status_code == 200
    assert search_resp.json()["total"] == 1
    assert search_resp.json()["items"][0]["full_name"] == "Rohan Verma"

    # Filter by qualification + year + experience + role + location
    filter_resp = client.get(
        "/api/admin/candidates?qualification=B.Sc&passed_out_year=2024&experience_level=Fresher&interested_job_role=QA&preferred_job_location=Bengaluru",
        headers=admin_headers,
    )
    assert filter_resp.status_code == 200
    assert filter_resp.json()["total"] == 1
    assert filter_resp.json()["items"][0]["id"] == priya_id

    # View detail
    detail = client.get(f"/api/admin/candidates/{priya_id}", headers=admin_headers)
    assert detail.status_code == 200
    assert detail.json()["email"] == "priya@example.com"

    # Update candidate
    upd = client.put(
        f"/api/admin/candidates/{priya_id}",
        headers=admin_headers,
        json={"preferred_job_location": "Pune", "expected_salary": "4.2 LPA"},
    )
    assert upd.status_code == 200
    assert upd.json()["preferred_job_location"] == "Pune"
    assert upd.json()["expected_salary"] == "4.2 LPA"

    # Download resume
    dl = client.get(f"/api/admin/candidates/{priya_id}/resume", headers=admin_headers)
    assert dl.status_code == 200
    assert dl.headers["content-type"] == "application/pdf"
    assert dl.content.startswith(b"%PDF-")

    # Export CSV & Excel
    csv_resp = client.get("/api/admin/candidates/export?format=csv", headers=admin_headers)
    assert csv_resp.status_code == 200
    assert "Priya Nair" in csv_resp.text
    assert "Rohan Verma" in csv_resp.text

    xlsx_resp = client.get("/api/admin/candidates/export?format=xlsx", headers=admin_headers)
    assert xlsx_resp.status_code == 200
    assert xlsx_resp.content[:2] == b"PK"  # XLSX zip signature
    wb = load_workbook(io.BytesIO(xlsx_resp.content))
    assert "Previous Employment" in wb.sheetnames
    assert wb["Previous Employment"].max_row == 3  # header + 2 employment records for Rohan

    # Delete candidate
    del_resp = client.delete(f"/api/admin/candidates/{priya_id}", headers=admin_headers)
    assert del_resp.status_code == 204
    assert client.get(f"/api/admin/candidates/{priya_id}", headers=admin_headers).status_code == 404
