# LeadLens Backend (Enterprise Multi-Tenant Edition).

LeadLens is an enterprise SaaS platform built with FastAPI and PostgreSQL using a **Bridge Model Multi-Tenant Architecture**:
- **Master Database**: Single centralized control plane storing organization metadata, registration requests, internal owner users, global routing user directory, and cryptographic setup invites.
- **Tenant Database**: Completely isolated database per client organization containing client users, call logs, recordings, and analytics data.

---

## 🚀 Key Features

- **Bridge-Model Multi-Tenancy**: Dynamic database resolution and pooled engine caching per tenant.
- **Client Onboarding Flow**:
  1. Prospective client registration request (`POST /register`).
  2. Queue review by internal team (`/owner/registrations`).
  3. Approval sequence (Auto organization creation, database provisioning, initial Super Admin creation, global user routing entry, and 48-hour cryptographic setup invite link dispatch via SMTP).
  4. Token validation and password activation (`/setup/{token}`).
- **Pluggable Database Provisioning**: Abstract strategy pattern supporting dynamic PostgreSQL creation or pooled/testing databases.
- **Alembic Dual Migration Heads**: Separate migration heads for Master schema (`alembic/master`) and Client schema (`alembic/tenant`).
- **Security**: Password hashing with bcrypt, setup token hashing with SHA-256 at rest, and JWT bearer authentication for internal owner routes.

---

## 🛠️ Project Structure

```
app/
├── main.py                      # FastAPI app instance, router registration, lifespan startup/shutdown
├── core/
│   ├── config.py                 # Pydantic v2 settings configuration
│   ├── security.py                # JWT authentication, bcrypt hashing, SHA-256 setup token hashing
│   └── database.py                # Master engine, TenantBase, tenant engine cache & resolver
├── modules/
│   ├── registration/            # Public signup & request status checking
│   ├── owner_portal/            # Internal staff authentication, registration review & approval/rejection
│   ├── organizations/           # Organization models & database provisioning service
│   ├── directory/               # Global routing user directory (email -> org_id -> tenant_user_id)
│   ├── setup/                   # Setup invite token validation & account password activation
│   └── tenant_users/            # Client database User models & Super Admin initialization
├── shared/
│   ├── email/                   # Abstract EmailServiceInterface with SMTP and Console providers
│   └── exceptions.py            # Shared domain exception handlers (400, 401, 403, 404, 409)
├── alembic/
│   ├── master/                  # Migrations for Master Database schema
│   └── tenant/                  # Migrations replayed per Tenant Database schema
└── tests/                       # Complete pytest suite
```

---

## ⚡ Quick Start

### 1. Clone & Setup Environment
```bash
python -m venv .venv
# On Windows:
.\.venv\Scripts\activate
# On Linux/macOS:
source .venv/bin/activate

pip install -r requirements.txt
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and configure your database and email credentials:
```bash
cp .env.example .env
```

### 3. Run Application Server
```bash
uvicorn app.main:app --reload
```
Interactive API documentation will be available at:
- **Swagger UI**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **ReDoc**: [http://localhost:8000/redoc](http://localhost:8000/redoc)

### 4. Run Test Suite
```bash
pytest -v
```
