# Pallavi Boutique

**"Where Tradition Meets Creativity."**

A full-stack boutique management web application built for small and medium-sized boutique owners to replace manual registers, notebooks, spreadsheets, and scattered WhatsApp records with one centralized system.

> **Important Scope Note:** Kalakriti Studio is a private **boutique owner management dashboard** — not a customer-facing e-commerce marketplace. Payments are internal manual ledger records (no online payment gateway, checkout, or webhooks).

---

## Tech Stack

- **Frontend:** React.js (Vite), JavaScript, Tailwind CSS, React Router, Lucide React, Axios, React Hook Form, Zod
- **Backend:** Python, Django 5, Django REST Framework, Django ORM
- **Database:** Supabase PostgreSQL (via `DATABASE_URL` and Django migrations)
- **File Storage:** Supabase Storage (private bucket with backend-authorized signed URLs)
- **Authentication:** Django Session Authentication with CSRF protection and strict owner-level data isolation

---

## Project Structure

```text
KALAKRITI STUDIO/
├── frontend/                  # React + Vite + Tailwind CSS
│   ├── src/
│   │   ├── components/        # Reusable UI components & form modals
│   │   ├── context/           # AuthContext & ToastContext
│   │   ├── layouts/           # DashboardLayout (Sidebar + Navbar)
│   │   ├── pages/             # Login, Dashboard, Orders, OrderDetails, Customers,
│   │   │                      # CustomerDetails, Designs, Inventory, Payments, Settings
│   │   ├── services/          # Axios API client with CSRF handling
│   │   └── utils/             # Constants & formatters
│   ├── .env.example
│   └── package.json
│
├── backend/                   # Django + DRF
│   ├── config/                # Settings, URLs, WSGI/ASGI
│   ├── core/                  # Shared UUIDv7 models, permissions, storage service, tests
│   ├── accounts/              # Custom User (email login), auth endpoints, create_owner CLI
│   ├── customers/             # Customer & CustomerMeasurement models and APIs
│   ├── designs/               # Design collection + secure image upload APIs
│   ├── inventory/             # Inventory items, transactions & low-stock alerts
│   ├── orders/                # Orders, OrderItems, atomic order numbers, status history, dashboard APIs
│   ├── payments/              # Internal payment records, balance & overpayment/duplicate guards
│   ├── supabase/
│   │   └── rls_policies.sql   # Hardens public schema against direct PostgREST access
│   ├── .env.example
│   ├── manage.py
│   └── requirements.txt
│
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js** v18+ and **npm**
- **Python** 3.11+ (tested on Python 3.14)
- **Git**
- A **Supabase** project (for PostgreSQL database & private Storage bucket)

---

## 1. Supabase Setup (Database & Storage)

### A. PostgreSQL Database
1. Create a new project in [Supabase](https://supabase.com/dashboard).
2. Go to **Project Settings → Database → Connection string**.
3. Copy the **URI** (Session pooler or Transaction pooler). Example:
   ```text
   postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
   ```
4. Paste it into `backend/.env` as `DATABASE_URL`.

### B. Storage Bucket (Private)
1. Go to **Storage → New bucket** in Supabase.
2. Name it `kalakriti-designs` (or match `SUPABASE_STORAGE_BUCKET`).
3. Keep the bucket **Private**.
4. Recommended restrictions:
   - Allowed MIME types: `image/jpeg`, `image/png`, `image/webp`
   - File size limit: `5 MB`
5. Go to **Project Settings → API** and copy:
   - Project URL → `SUPABASE_URL`
   - `service_role` secret key → `SUPABASE_SERVICE_ROLE_KEY` (backend only — **never** put this in `frontend/.env`).

### C. Harden Public Schema (After Migrations)
Once you run Django migrations against Supabase PostgreSQL (Step 3), run the SQL file `backend/supabase/rls_policies.sql` in the Supabase SQL Editor. This enables Row Level Security (RLS) on Django's tables and revokes access from `anon` and `authenticated` PostgREST roles so data can only be accessed through the Django REST API.

---

## 2. Backend Setup

```powershell
# From the project root
python -m venv backend\.venv
backend\.venv\Scripts\Activate.ps1

pip install -r backend\requirements.txt
```

Copy the environment template:
```powershell
Copy-Item backend\.env.example backend\.env
```

Edit `backend\.env`:
- **Production / Supabase mode:** Set `DEBUG=False`, a strong `DJANGO_SECRET_KEY`, `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS`.
- **Local dev without Supabase credentials yet:** Set `DEBUG=True`, `USE_SQLITE_FOR_LOCAL_DEV=True`, `SESSION_COOKIE_SECURE=False`, `CSRF_COOKIE_SECURE=False`. (The Settings page clearly reports when running in local fallback mode.)

---

## 3. Run Migrations & Create Owner Account

```powershell
python backend\manage.py migrate
python backend\manage.py create_owner --email owner@kalakritistudio.com --name "Your Name"
```

Start the Django development server:
```powershell
python backend\manage.py runserver
```
The API will be available at `http://127.0.0.1:8000/api/` (health check: `http://127.0.0.1:8000/api/health/`).

---

## 4. Frontend Setup

In a new terminal:
```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open `http://localhost:5173` and sign in with the owner account created in Step 3.

> In local development, Vite proxies `/api` requests to `http://127.0.0.1:8000` so session cookies and CSRF protection work seamlessly on the same origin.

---

## 5. Testing

### Backend Automated Tests
```powershell
backend\.venv\Scripts\python.exe backend\manage.py test core --verbosity=2
```
Covers:
- Owner login, logout, session check, invalid credentials, unauthenticated rejection
- Customer CRUD, normalized duplicate phone detection, measurement CRUD, owner data isolation
- Order creation with atomic `KS-YYYY-XXXX` IDs, item calculations, delivery date validation, status transitions & timeline history
- Payment balance calculation, overpayment guard, duplicate payment guard, today's sales calculation, deletion protection when payments exist, and history preservation on cancellation
- Design image upload validation, owner-isolated media access, and deletion
- Inventory transactions, low-stock status transitions, and negative stock prevention

### Frontend Production Build
```powershell
npm --prefix frontend run build
```

---

## 6. Deployment Checklist

- **Frontend (e.g., Vercel / Netlify / Cloudflare Pages):**
  - Build command: `npm run build`
  - Output directory: `dist`
  - Set `VITE_API_BASE_URL=https://api.your-domain.com/api`
- **Backend (e.g., Render / Railway / Fly.io):**
  - Start command: `gunicorn config.wsgi:application`
  - Run `python manage.py collectstatic --noinput` and `python manage.py migrate` during deploy
  - Set `DEBUG=False`, `USE_SQLITE_FOR_LOCAL_DEV=False`, `DATABASE_URL`, `DJANGO_SECRET_KEY`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`
  - Keep `SESSION_COOKIE_SECURE=True` and `CSRF_COOKIE_SECURE=True` (HTTPS required in production)
  - Note: If frontend and backend are hosted on different domains (cross-site), configure `SESSION_COOKIE_SAMESITE=None` and `CSRF_COOKIE_SAMESITE=None` over HTTPS, or route `/api` through the same domain via a reverse proxy.

---

## 7. Current Integration Status

- **Backend API & Models:** Implemented and verified via automated tests.
- **React Frontend:** Implemented and verified via Vite production build.
- **Supabase PostgreSQL & Storage:** Code integration and RLS hardening SQL are complete and ready; awaiting live `DATABASE_URL`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` credentials in `backend/.env` to connect to your Supabase project.
