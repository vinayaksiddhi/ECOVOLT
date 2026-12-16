# System Architecture
## E-Cycle – Smart E-Waste Collection, Disposal and Management Platform

**Version:** 1.0  
**Last Updated:** 2026-12-16

---

## 1. High-Level Architecture Overview

E-Cycle follows a decoupled **Client–Server–Database** three-tier architecture with managed **Supabase Auth** and **Supabase Storage**, keeping the React frontend strictly separate from backend business rules and database access.

```mermaid
flowchart TB
    subgraph Client["Frontend (React + Vite + TypeScript)"]
        UI["Role-Based Portals\n(Public / Citizen / Recycler / Admin)"]
        TQ["TanStack Query + Axios/Fetch Client"]
        LF["Leaflet + OpenStreetMap"]
        SB_Client["Supabase JS Client (Anon Key Only)"]
    end

    subgraph Backend["Backend API (Node.js + Express + TypeScript)"]
        MW["Middleware\n(CORS, Helmet, Rate Limit, Auth JWT, RBAC, Zod)"]
        CTRL["REST Controllers & Services"]
        SM["Request Lifecycle State Machine"]
        PRISMA["Prisma ORM"]
    end

    subgraph External["Supabase Platform & Storage"]
        AUTH["Supabase Auth (JWT / JWKS)"]
        STOR["Supabase Storage (ewaste-images bucket)"]
        PG[("PostgreSQL Database")]
    end

    UI --> TQ
    UI --> LF
    UI --> SB_Client
    SB_Client <-->|"Sign Up / Sign In / Reset Password"| AUTH
    TQ -->|"HTTPS JSON + Bearer JWT"| MW
    MW --> CTRL
    CTRL --> SM
    CTRL --> PRISMA
    CTRL -->|"Service Role Upload / Signed/Public URL"| STOR
    MW <-->|"Verify JWT"| AUTH
    PRISMA <-->|"SQL over TLS"| PG
```

---

## 2. Frontend Architecture

- **Framework & Build:** React 18+ with Vite and strict TypeScript (`frontend/`).
- **Styling & Design System:** Tailwind CSS with semantic design tokens (Deep Forest Green `#14532D`, Emerald `#10B981`, Off-white `#F8FAF9`, Charcoal `#1E293B`). Shared reusable components in `src/components/ui/` (Button, Input, Select, Textarea, Card, Badge, Table, Modal, ConfirmDialog, Skeleton, EmptyState, Toast).
- **Routing & Portals:** React Router v6+ with four distinct layout shells:
  - `PublicLayout`: Landing, About, How It Works, Disposal Guide, Find Recyclers, Login, Register, Forgot/Reset Password.
  - `UserLayout` (`/dashboard/*`): Citizen dashboard, Raise Request, My Requests, Request Details, Find Recyclers, Disposal Guide, Notifications, Profile & Settings.
  - `RecyclerLayout` (`/recycler/*`): Recycler overview, Incoming Requests, Accepted Requests, Pickup Schedule, Collection Management, Processing Updates, Request Details, Partner Profile.
  - `AdminLayout` (`/admin/*`): Admin overview, User Management, Recycler Management, Partner Verification, Category Management, Request Management, Disposal Records, Analytics & Reports, System Settings.
- **State & Forms:**
  - **TanStack Query** manages server state, caching, refetching after mutations, and loading/error states.
  - **React Hook Form + Zod** handles client-side schema validation mirroring backend Zod schemas.
  - **AuthContext** listens to `supabase.auth.onAuthStateChange` and fetches `/api/auth/me` so UI permissions reflect the authoritative PostgreSQL user role.
- **Maps:** `leaflet` + `react-leaflet` rendering OpenStreetMap tiles with standard attribution. No paid Google Maps or Mapbox keys required.

---

## 3. Backend Architecture

- **Runtime & Framework:** Node.js + Express.js + TypeScript (`backend/`).
- **Layered Structure:**
  - `src/config/`: Environment validation (Zod-parsed `env.ts`), Prisma client singleton, Supabase Admin client.
  - `src/middleware/`: `authenticate` (verifies Bearer JWT via Supabase Auth, loads `User` + `Profile` + `Partner` from PostgreSQL), `requireRole(...roles)`, `validate(schema)`, `rateLimiter`, `errorHandler`.
  - `src/modules/`: Domain modules (`auth`, `users`, `categories`, `items`, `partners`, `requests`, `schedules`, `disposal-records`, `notifications`, `analytics`, `uploads`).
  - `src/domain/`: Pure request lifecycle state machine (`requestLifecycle.ts`) defining valid transitions, allowed actor roles per transition, and required fields (e.g., rejection reason).
- **Security Controls:**
  - `helmet` HTTP security headers.
  - `cors` restricted to configured `FRONTEND_URL`.
  - `express-rate-limit` on `/api/auth/*`, `/api/uploads/*`, and mutation endpoints.
  - Service-role Supabase key exists **only** on the backend `.env`.

---

## 4. Database Architecture

- **Engine:** PostgreSQL (hosted on Supabase PostgreSQL or compatible PostgreSQL instance).
- **ORM & Migrations:** Prisma ORM (`backend/prisma/schema.prisma`), with versioned SQL migrations (`prisma migrate`) and deterministic idempotent seed script (`prisma/seed.ts`) clearly flagging demo entities with `isDemo: true`.
- **Transactions:** All multi-table mutations use `prisma.$transaction`:
  - Creating a request (`EwasteRequest` + initial `StatusHistory` + partner `Notification`).
  - Advancing status (`EwasteRequest.status` update + `StatusHistory` insert + `Notification` insert).
  - Confirming handover/completion (`EwasteRequest` update + `DisposalRecord` upsert + `StatusHistory` + `Notification`).
  - Scheduling pickup (`PickupSchedule` upsert + `EwasteRequest` status to `PICKUP_SCHEDULED` + `StatusHistory` + `Notification`).

---

## 5. Authentication & Role-Based Access Architecture

```mermaid
sequenceDiagram
    participant U as Browser (React)
    participant SA as Supabase Auth
    participant API as Express Backend
    participant DB as PostgreSQL

    U->>SA: signInWithPassword(email, password)
    SA-->>U: access_token (JWT) + session
    U->>API: GET /api/auth/me (Authorization: Bearer JWT)
    API->>SA: auth.getUser(JWT)
    SA-->>API: verified auth user (sub, email)
    API->>DB: SELECT User + Profile + Partner WHERE id = sub
    DB-->>API: User(role, isActive)
    API-->>U: { user, profile, partner }
```

- **Role Integrity:** Public registration (`POST /api/auth/sync-profile` after Supabase signup) only creates `CITIZEN` users. Even if a client modifies metadata, the backend uses PostgreSQL `User.role` as the single source of truth.
- **Recycler & Admin Provisioning:**
  - Initial `ADMIN` is seeded/provisioned server-side via CLI/seed script.
  - `ADMIN` can provision `RECYCLER` users via `POST /api/admin/recyclers` (creates Supabase Auth user with admin API + PostgreSQL `User(role=RECYCLER)` + `Profile` + `Partner` inside a controlled backend flow).

---

## 6. File Upload Flow

1. Citizen selects an image (`JPG`/`PNG`/`WEBP`, max 5 MB) in the E-Waste Registration form.
2. Frontend validates file size/type locally for instant feedback and submits `multipart/form-data` to `POST /api/uploads/item-image`.
3. Backend `multer` (memory storage, `limits: { fileSize: 5 * 1024 * 1024 }`) + magic-byte/MIME validation verifies the file.
4. Backend uploads the buffer to Supabase Storage bucket `ewaste-images` under path `items/{userId}/{uuid}.{ext}` using the server-side Supabase client and returns `{ imagePath, imageUrl }`.
5. Frontend includes `{ imagePath, imageUrl }` when submitting `POST /api/items`.

---

## 7. Request Lifecycle Data Flow

```mermaid
stateDiagram-v2
    [*] --> SUBMITTED: Citizen submits request
    SUBMITTED --> UNDER_REVIEW: Recycler reviews
    SUBMITTED --> ACCEPTED: Recycler accepts
    SUBMITTED --> REJECTED: Recycler rejects (reason required)
    SUBMITTED --> CANCELLED: Citizen/Admin cancels

    UNDER_REVIEW --> ACCEPTED: Recycler accepts
    UNDER_REVIEW --> REJECTED: Recycler rejects (reason required)
    UNDER_REVIEW --> CANCELLED: Citizen/Admin cancels

    ACCEPTED --> PICKUP_SCHEDULED: Recycler schedules pickup (PICKUP mode)
    ACCEPTED --> RECEIVED: Recycler confirms drop-off handover (DROPOFF mode)
    ACCEPTED --> CANCELLED: Citizen/Admin cancels

    PICKUP_SCHEDULED --> COLLECTED: Recycler marks collected
    PICKUP_SCHEDULED --> CANCELLED: Citizen/Admin cancels

    COLLECTED --> RECEIVED: Recycler confirms facility receipt
    RECEIVED --> PROCESSING: Recycler logs processing update
    RECEIVED --> COMPLETED: Recycler completes & logs DisposalRecord
    PROCESSING --> COMPLETED: Recycler completes & logs DisposalRecord
```

---

## 8. Deployment Architecture

- **Frontend:** Static production bundle (`npm run build` → `dist/`) deployable to Vercel, Netlify, or static CDN, configured with `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY`.
- **Backend:** Compiled TypeScript Node server (`npm run build` → `dist/server.js`) deployable to Render, Railway, or Fly.io, configured with `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `FRONTEND_URL`, and `PORT`.
- **Database & Storage:** Managed PostgreSQL + Supabase Auth + Supabase Storage.
