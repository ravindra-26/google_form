# PharmaTalent Consultancy — Candidate Registration & Admin Portal

A full-stack pharmaceutical job consultancy registration web application built with **React.js + Material UI**, **Python FastAPI**, **PostgreSQL**, **JWT Authentication**, **Secure PDF Resume Storage**, and **Google Sheets API Synchronization**.

---

## Features

### Candidate Registration Portal (`/`)
- **Personal Information:** Full Name, Mobile Number (10-digit validated), WhatsApp Number (with "Same as Mobile" option), Email Address, Current Location, Date of Birth (age 18–70 validation).
- **Educational Information:** Qualification (`B.Sc`, `M.Sc`, `B.Pharm`, `M.Pharm`, `D.Pharm`, `B.Com`, `BBA`, `BCA`, `B.Tech`, `MBA`, or custom), Specialization, College Name, University Name, Passed Out Year (`2020–2026`), Percentage (`0–100%`).
- **Job Information:** Fresher / Experienced, Total Experience, Interested Job Role (pharma roles + custom input), Preferred Job Location, Expected Salary, Notice Period.
- **Resume Upload:** PDF-only upload up to **5 MB** with client-side and server-side validation (extension, MIME type, size limit, and `%PDF-` magic-header check).
- **Google Sheets Sync:** Automatically appends newly registered candidates (Name, Mobile, Email, Qualification, Passed Out Year, Experience, Job Role, Location) to Google Sheets while preventing duplicate rows.

### Admin Dashboard (`/admin/login` & `/admin/dashboard`)
- **JWT Authentication:** Secure admin login (`POST /api/auth/login`) with bcrypt password hashing.
- **Live Analytics:** Total registered candidates, Freshers vs. Experienced breakdown, and Google Sheets sync count.
- **Search & Multi-Filter:** Search by name or mobile number; filter by qualification, passed-out year, Fresher/Experienced, job role, and preferred location.
- **Full Management:** View complete candidate profile, edit details, delete candidate records (removes stored resume file too), download PDF resumes, retry Google Sheets sync, and export filtered/all records to **CSV** or **Excel (.xlsx)**.

---

## Project Structure

See [ARCHITECTURE.md](ARCHITECTURE.md) for the complete architecture and PostgreSQL schema reference.

---

## Local Setup Instructions

### 1. Prerequisites
- **Python 3.11+**
- **Node.js 18+** & **npm**
- **PostgreSQL 14+** (or Docker Desktop)

### 2. PostgreSQL Database Setup
Create a PostgreSQL database named `pharmatalent_db`:
```sql
CREATE DATABASE pharmatalent_db;
```
*(Or use `docker compose up -d postgres` to start PostgreSQL automatically.)*

### 3. Backend Setup (FastAPI)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```
Update `backend/.env` with your PostgreSQL `DATABASE_URL`, a strong `JWT_SECRET_KEY`, and your preferred `ADMIN_USERNAME` / `ADMIN_PASSWORD`.

Start the FastAPI server:
```powershell
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
- API Docs (Swagger UI): `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/api/health`

Tables (`admins`, `candidates`, `resume_records`) and the initial admin user are created automatically on startup.

### 4. Frontend Setup (React + Material UI)
```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```
- Candidate Form: `http://localhost:5173/`
- Admin Login: `http://localhost:5173/admin/login`

---

## Google Sheets API Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Enable **Google Sheets API** and **Google Drive API**.
3. Create a **Service Account** (`IAM & Admin` → `Service Accounts`), generate a JSON key, and save it as `backend/service-account.json`.
4. Open your target Google Sheet, click **Share**, and grant **Editor** access to the Service Account's `client_email`.
5. Copy the Spreadsheet ID from its URL:
   `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`
6. Update `backend/.env`:
   ```env
   GOOGLE_SHEETS_ENABLED=true
   GOOGLE_SPREADSHEET_ID=your_spreadsheet_id_here
   GOOGLE_WORKSHEET_NAME=Candidates
   GOOGLE_SERVICE_ACCOUNT_FILE=service-account.json
   ```
7. Restart the FastAPI backend. New candidate registrations will automatically sync to your Google Sheet, and duplicate mobile/email rows will be prevented.

---

## Running with Docker Compose

```powershell
copy .env.example .env
copy backend\.env.example backend\.env
docker compose up --build -d
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000/docs`

---

## Running Automated Tests

### Backend Tests (Pytest)
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend Production Build Check
```powershell
cd frontend
npm run build
```
