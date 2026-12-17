# ECOVOLT (E-Cycle) – Production Deployment Guide

This guide covers end-to-end production deployment of **E-Cycle (`ECOVOLT`)** across **Supabase** (PostgreSQL, Auth, private Storage), a **Node.js backend** (Render, Railway, or Fly.io), and a **React + Vite static frontend** (Vercel or Netlify).

> **Platform & Security Rules:**
> - Never commit `.env`, `backend/.env`, `frontend/.env`, database URLs, or `SUPABASE_SERVICE_ROLE_KEY`.
> - Never place `SUPABASE_SERVICE_ROLE_KEY` in `frontend/.env` or Vercel/Netlify `VITE_*` variables.
> - Keep Supabase **Confirm email** enabled in production authentication settings.

---

## 1. Prerequisites

- Node.js `>= 20` and npm `>= 10`
- A Supabase project (`PostgreSQL`, `Auth`, `Storage`)
- GitHub repository: `https://github.com/vinayaksiddhi/ECOVOLT.git`
- Cloud accounts for backend hosting (Render / Railway / Fly.io) and frontend hosting (Vercel / Netlify)

---

## 2. Supabase Project Configuration

### 2.1 Database Connection Strings
In Supabase Dashboard → **Project Settings → Database → Connection Strings**:
1. **`DATABASE_URL` (Transaction / PgBouncer Pooler, port `6543` or pooler host):**
   - Used by Express/Prisma at runtime (`?pgbouncer=true&connection_limit=1`).
2. **`DIRECT_URL` (Direct Connection `db.<ref>.supabase.co:5432` or Session Pooler `aws-0-<region>.pooler.supabase.com:5432`):**
   - Used exclusively by Prisma CLI migrations (`prisma migrate deploy` / `prisma migrate status`).
   - *Network note:* If your local workstation or CI runner is IPv4-only and `db.<ref>.supabase.co:5432` returns `P1001`, use the Supabase **Session Pooler** connection string for `DIRECT_URL`.

### 2.2 Auth & Redirect URLs
In Supabase Dashboard → **Authentication**:
1. Keep **Confirm email** enabled under **Providers → Email**.
2. Set **Site URL** to your production frontend URL (e.g., `https://ecovolt.vercel.app`).
3. Add **Redirect URLs**:
   - `https://ecovolt.vercel.app/login`
   - `https://ecovolt.vercel.app/reset-password`
   - `http://localhost:5173/login` *(local development)*
   - `http://localhost:5173/reset-password` *(local development)*

### 2.3 Private Storage Bucket (`ewaste-images`)
In Supabase Dashboard → **Storage**:
1. Create bucket named `ewaste-images` with **Public bucket = OFF** (private).
2. Do **not** add anonymous public read policies. All uploads and reads are mediated by the backend (`POST /api/v1/uploads/item-image`), which verifies file size (`<= 5 MB`) and JPEG/PNG/WEBP magic bytes, uploads using `SUPABASE_SERVICE_ROLE_KEY`, and issues short-lived signed URLs (`1 hour`).

---

## 3. PostgreSQL Migrations & Initial Seed Data

Run from `backend/` once `DATABASE_URL` and `DIRECT_URL` point to the target database:

```powershell
cd backend
npm.cmd install
npx.cmd prisma generate
npx.cmd prisma migrate deploy
npm.cmd run prisma:seed
```

Notes on seeding ([`backend/prisma/seed.ts`](../backend/prisma/seed.ts)):
- Seeds `10` core `EwasteCategory` records, including the dedicated `batteries-power-banks` pathway (`isBatteryCategory = true`).
- Seeds `3` demonstration partners flagged `isDemo = true` (`GreenCircuit North Collection Hub (Demo)`, `EcoDrop Electronics Recovery (Demo)`, and `Kaveri E-Scrap Processors (Demo Pending)`). Never treat `isDemo = true` partners as real verified collection entities.

---

## 4. Provisioning the Initial Administrator Account

Public registration (`/register` → `POST /api/v1/auth/sync-profile`) strictly assigns `CITIZEN` and rejects role escalation. A one-time CLI bootstrap script (`backend/prisma/provisionAdmin.ts`) links the first confirmed Supabase Auth account to a PostgreSQL `ADMIN` record without bypassing email confirmation or hardcoding passwords.

### Step 4.1 — Create and Confirm the Admin Email in Supabase Auth
1. Register the designated administrator email via `/register` (or create the user in **Supabase Dashboard → Authentication → Users** with email verification enabled) and **complete email confirmation** via the verification link sent to that inbox.
2. Note that `provision:admin` verifies `email_confirmed_at` in Supabase Auth and **refuses** unconfirmed accounts (`EMAIL_NOT_CONFIRMED`).

### Step 4.2 — Run the One-Time Bootstrap Script (`backend/`)
From `backend/` (with `DATABASE_URL`, `SUPABASE_URL`, and server-only `SUPABASE_SERVICE_ROLE_KEY` configured in `backend/.env`):

```powershell
cd backend
npm.cmd run provision:admin -- --email <CONFIRMED_ADMIN_EMAIL> --name "Platform Administrator"
```

- **One-Time Protection:** If any `ADMIN` row already exists in PostgreSQL, the script aborts (`INITIAL_ADMIN_ALREADY_EXISTS`). Seeded `isDemo` accounts and linked `RECYCLER` partner accounts are also blocked from promotion.
- **Verification:** The command prints `{ "status": "PROVISIONED_INITIAL_ADMIN", "userId": "<UUID>", "email": "...", "role": "ADMIN", "isActive": true }`.

### Step 4.3 — Subsequent Administrators & Recycler Invitations (In-App Portal Flow)
Once the initial `ADMIN` signs in via `/login` -> `/admin`:
- **Invite Subsequent Administrators (`/admin/admins` → `POST /api/v1/admin/admins`):** Sends a passwordless Supabase activation link (`inviteUserByEmail`) redirecting to `${APP_URL}/reset-password`. The invited Admin confirms their email and sets their own password before signing into `/admin`. Never assigns temporary passwords.
- **Invite & Verify Authorised Recyclers (`/admin/recyclers` → `POST /api/v1/admin/recyclers`):** Sends a passwordless Supabase activation link redirecting to `${APP_URL}/reset-password`. Every newly invited recycler partner starts in `VerificationStatus.PENDING` and displays onboarding states (`INVITATION_SENT` → `PENDING_EMAIL_CONFIRMATION` → `PENDING_ADMIN_APPROVAL` → `APPROVED_ACTIVE` / `REJECTED_OR_INACTIVE`), requiring explicit Admin approval in `/admin/verification` before appearing in the public directory or receiving requests.
- **Resend Activation Links (`POST /api/v1/admin/users/:id/resend-invite`):** Available directly in `/admin/admins`, `/admin/users`, and `/admin/recyclers` for unconfirmed accounts (`409` if already confirmed).

---

## 5. Backend Deployment (Render / Railway / Fly.io)

Configure a Web Service with **Root Directory:** `backend`:

- **Build Command:** `npm install && npm run build` *(Note: `postinstall` automatically runs `prisma generate` before `tsc -p tsconfig.json`)*
- **Start Command:** `npm start` *(executes `node dist/server.js`)*
- **Health Check Path:** `/health`

### Required Backend Environment Variables

| Variable | Example / Production Guidance |
| :--- | :--- |
| `NODE_ENV` | `production` |
| `PORT` | Provided automatically by host (or `4000`) |
| `FRONTEND_URL` | `https://your-app.vercel.app` (supports comma-separated origins, e.g., production + preview domain; never `*`) |
| `APP_URL` | Primary production URL used for Supabase invite & verification redirect links (e.g., `https://your-app.vercel.app`; falls back to primary `FRONTEND_URL` origin; localhost redirects rejected when `NODE_ENV=production`) |
| `DATABASE_URL` | PostgreSQL pooler URL (`postgresql://...`) |
| `DIRECT_URL` | PostgreSQL direct or session-pooler URL (`postgresql://...`) |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `SUPABASE_ANON_KEY` | Supabase project `anon` key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase `service_role` secret (**server-only**) |
| `SUPABASE_STORAGE_BUCKET` | `ewaste-images` |

*(The Express server configures `app.set('trust proxy', 1)`, `helmet()`, allowlisted CORS, and rate limiting automatically.)*

---

## 6. Frontend Deployment (Vercel / Netlify)

Configure a static/Vite project with **Root Directory:** `frontend`:

- **Build Command:** `npm run build` *(runs `tsc -b && vite build`)*
- **Output Directory:** `dist`
- **SPA Routing:** Pre-configured via [`frontend/vercel.json`](../frontend/vercel.json) (Vercel) and [`frontend/public/_redirects`](../frontend/public/_redirects) (Netlify) so direct visits and browser reloads on `/dashboard/*`, `/recycler/*`, `/admin/*`, and `/reset-password` serve `index.html`.

### Required Frontend Environment Variables

| Variable | Example / Production Guidance |
| :--- | :--- |
| `VITE_API_BASE_URL` | `https://your-backend.onrender.com/api/v1` |
| `VITE_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Supabase project `anon` key (public client key only) |

---

## 7. Post-Deployment Smoke Tests

After deploying both services:

1. **Health Endpoint:**
   ```bash
   curl https://your-backend.onrender.com/health
   # Expected HTTP 200: {"status":"ok","service":"ecycle-backend","environment":"production","database":"connected","supabaseConfigured":true,...}
   ```
2. **Public Categories & Battery Pathway:**
   ```bash
   curl https://your-backend.onrender.com/api/v1/categories
   # Expected HTTP 200 with 10 categories including "batteries-power-banks"
   ```
3. **Auth Boundary Guard:**
   ```bash
   curl -i https://your-backend.onrender.com/api/v1/admin/analytics
   # Expected HTTP 401 UNAUTHORIZED
   ```
4. **Frontend SPA Reload Check:** Open `https://your-app.vercel.app/disposal-guide` and `https://your-app.vercel.app/recyclers`, verify data loads with no CORS errors in DevTools, and hard-refresh (`Ctrl+Shift+R`) to confirm SPA rewrites work cleanly.

---

## 8. Troubleshooting Common Failures

| Symptom | Root Cause | Resolution |
| :--- | :--- | :--- |
| CORS blocked in browser | `FRONTEND_URL` does not match exact origin (scheme/host/port) or has trailing slash mismatch | Set `FRONTEND_URL=https://exact-frontend-domain` (comma-separate multiple origins); redeploy backend |
| `P1001: Can't reach database server` on `prisma migrate` | `DIRECT_URL` uses IPv6-only direct host `db.*.supabase.co:5432` from IPv4 network | Switch `DIRECT_URL` to Supabase Session Pooler connection string (port `5432`) |
| `404` on browser refresh at `/dashboard` or `/login` | Static host lacks SPA rewrite rules | Ensure `frontend/vercel.json` (Vercel) or `frontend/public/_redirects` (Netlify) is deployed |
| Email confirmation link points to `localhost` | Supabase **Site URL** / **Redirect URLs** not updated | Update Supabase Authentication URL configuration to production frontend domain |
| `403 PARTNER_NOT_VERIFIED` for recycler | Newly created/pending partner not yet approved | Sign in as `ADMIN` → `/admin/verification` → approve partner to `VERIFIED` |
| Image upload fails `502` / bucket error | Bucket missing or misnamed | Verify `SUPABASE_STORAGE_BUCKET=ewaste-images` exists in Supabase Storage and stays **Private** |
