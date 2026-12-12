# PharmaTalent Consultancy — Candidate Registration & Admin Portal Architecture

## 1. Overview
A full-stack web application for a pharmaceutical job consultancy enabling candidates to register with personal, educational, and job details plus PDF resume upload, automatic synchronization to Google Sheets, and a JWT-protected Admin Dashboard to search, filter, inspect, edit, delete, download resumes, and export candidate records.

## 2. Folder Structure
```text
google_form/
├── ARCHITECTURE.md                  # System & database architecture specification
├── README.md                        # Complete setup, configuration, and run guide
├── docker-compose.yml               # PostgreSQL + Backend + Frontend orchestration
├── .env.example                     # Root environment variables template
│
├── backend/
│   ├── requirements.txt             # Python dependencies
│   ├── .env.example                 # Backend environment variables template
│   ├── Dockerfile                   # Backend container definition
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                  # FastAPI entrypoint, CORS, lifespan, routers
│   │   ├── core/
│   │   │   ├── config.py            # Pydantic settings & env validation
│   │   │   ├── database.py          # SQLAlchemy engine, SessionLocal, Base
│   │   │   └── security.py          # Password hashing (bcrypt) & JWT creation/verification
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   ├── admin.py             # AdminUser ORM model
│   │   │   ├── candidate.py         # Candidate ORM model
│   │   │   └── resume.py            # ResumeRecord ORM model (1:1 / 1:N with Candidate)
│   │   ├── schemas/
│   │   │   ├── __init__.py
│   │   │   ├── auth.py              # Login & Token schemas
│   │   │   └── candidate.py         # Candidate create, update, response, list, stats schemas
│   │   ├── services/
│   │   │   ├── __init__.py
│   │   │   ├── storage.py           # Secure PDF validation (magic bytes + size) & disk storage
│   │   │   ├── google_sheets.py     # Google Sheets API integration & duplicate prevention
│   │   │   └── export.py            # CSV & Excel (.xlsx) export generator
│   │   └── api/
│   │       ├── __init__.py
│   │       ├── deps.py              # DB session & current_admin JWT dependency
│   │       └── routes/
│   │           ├── __init__.py
│   │           ├── auth.py          # /api/auth/login, /api/auth/me
│   │           ├── candidates.py    # Public /api/candidates/register
│   │           └── admin.py         # /api/admin/candidates, stats, resume download, export
│   ├── uploads/
│   │   └── resumes/                 # Securely named UUID-based PDF storage
│   └── tests/
│       ├── conftest.py              # Pytest fixtures (isolated test DB, mocked Sheets)
│       ├── test_registration.py     # Form validation, PDF check, duplicate check, Sheets sync
│       └── test_admin.py            # JWT auth, filters, search, CRUD, resume download, export
│
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    ├── Dockerfile
    ├── .env.example
    └── src/
        ├── main.jsx                 # React entrypoint
        ├── App.jsx                  # Routing & Auth context provider
        ├── theme.js                 # Material UI Blue/White/Purple corporate theme
        ├── api/
        │   └── client.js            # Axios instance + auth interceptor + API methods
        ├── context/
        │   └── AuthContext.jsx      # Admin JWT session management
        ├── components/
        │   ├── Header.jsx           # Corporate header with consultancy name, logo & nav
        │   ├── Footer.jsx           # Clean corporate footer
        │   ├── ProtectedRoute.jsx   # JWT route guard for Admin Dashboard
        │   ├── CandidateForm.jsx    # Multi-section validated candidate registration form
        │   └── CandidateDetailDialog.jsx # View / Edit candidate modal for Admin
        └── pages/
            ├── RegisterPage.jsx     # Public candidate registration landing & form
            ├── AdminLoginPage.jsx   # Secure Admin login page
            └── AdminDashboardPage.jsx # Stats, search, multi-filter, table, export, CRUD
```

## 3. PostgreSQL Database Schema

### `admins`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` / `SERIAL` | Primary Key |
| `username` | `VARCHAR(100)` | Unique, Not Null |
| `email` | `VARCHAR(255)` | Unique, Not Null |
| `hashed_password` | `VARCHAR(255)` | Not Null |
| `full_name` | `VARCHAR(150)` | Not Null |
| `is_active` | `BOOLEAN` | Default `True` |
| `created_at` | `TIMESTAMPTZ` | Default `NOW()` |

### `candidates`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | Primary Key |
| `full_name` | `VARCHAR(150)` | Not Null, Indexed |
| `mobile_number` | `VARCHAR(15)` | Unique, Not Null, Indexed |
| `whatsapp_number` | `VARCHAR(15)` | Not Null |
| `email` | `VARCHAR(255)` | Unique, Not Null, Indexed |
| `current_location` | `VARCHAR(150)` | Not Null |
| `date_of_birth` | `DATE` | Not Null |
| `qualification` | `VARCHAR(100)` | Not Null, Indexed |
| `specialization` | `VARCHAR(150)` | Not Null |
| `college_name` | `VARCHAR(200)` | Not Null |
| `university_name` | `VARCHAR(200)` | Not Null |
| `passed_out_year` | `INTEGER` | Not Null, Indexed |
| `percentage` | `NUMERIC(5,2)` | Not Null |
| `experience_level` | `VARCHAR(20)` | Not Null (`Fresher` / `Experienced`), Indexed |
| `total_experience` | `VARCHAR(50)` | Not Null (e.g., `0 Years` or `2.5 Years`) |
| `interested_job_role` | `VARCHAR(150)` | Not Null, Indexed |
| `preferred_job_location` | `VARCHAR(150)` | Not Null, Indexed |
| `expected_salary` | `VARCHAR(100)` | Not Null |
| `notice_period` | `VARCHAR(50)` | Not Null |
| `sheets_synced` | `BOOLEAN` | Default `False` |
| `sheets_sync_status` | `VARCHAR(500)` | Nullable (status or error message) |
| `created_at` | `TIMESTAMPTZ` | Default `NOW()` |
| `updated_at` | `TIMESTAMPTZ` | Auto-updated |

### `resume_records`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | Primary Key |
| `candidate_id` | `UUID` | Foreign Key -> `candidates.id` (`ON DELETE CASCADE`), Unique |
| `original_filename` | `VARCHAR(255)` | Not Null |
| `stored_filename` | `VARCHAR(255)` | Unique, Not Null (UUID filename) |
| `storage_path` | `VARCHAR(500)` | Not Null |
| `content_type` | `VARCHAR(100)` | Not Null (`application/pdf`) |
| `file_size_bytes` | `INTEGER` | Not Null (<= 5,242,880) |
| `sha256_hash` | `VARCHAR(64)` | Not Null |
| `uploaded_at` | `TIMESTAMPTZ` | Default `NOW()` |

## 4. API Endpoints
- `GET /api/health` — Service & DB health check
- `POST /api/candidates/register` — Multipart form submission (all candidate fields + PDF resume); validates input, checks duplicate mobile/email, saves DB + resume file, syncs to Google Sheets (preventing duplicate rows), returns created candidate + sync status
- `POST /api/auth/login` — Admin login returning JWT bearer token
- `GET /api/auth/me` — Current authenticated admin profile
- `GET /api/admin/stats` — Total candidates, fresher/experienced counts, sheets synced count, top roles/qualifications
- `GET /api/admin/candidates` — Paginated candidate list with search (`name`, `mobile`) & filters (`qualification`, `passed_out_year`, `experience_level`, `interested_job_role`, `preferred_job_location`)
- `GET /api/admin/candidates/{id}` — Single candidate full details + resume metadata
- `PUT /api/admin/candidates/{id}` — Edit candidate details
- `DELETE /api/admin/candidates/{id}` — Delete candidate record and associated resume file
- `GET /api/admin/candidates/{id}/resume` — Secure PDF resume download
- `GET /api/admin/candidates/export?format=csv|xlsx` — Export filtered or all candidates to CSV or Excel (.xlsx)
