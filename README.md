# ECOVOLT – Precision E-Waste Recovery & Authorised Recycling Platform

**ECOVOLT** is a full-stack electronic waste coordination and information platform connecting households and organisations with verified e-waste recyclers, providing dedicated battery-safety pathways, interactive partner discovery, and auditable handover tracking.

> **Platform Scope Notice:** ECOVOLT is a digital coordination and information platform. It does not independently collect, transport, recycle, or certify e-waste; physical waste handling is performed solely by authorised external partners.

---

## Technology Stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Lucide React, Recharts, Leaflet (OpenStreetMap)
- **Backend:** Node.js, Express.js, TypeScript, Zod, Prisma ORM, Helmet, CORS, Express Rate Limit
- **Database & Services:** PostgreSQL (via Prisma), Supabase Auth, Supabase Storage

---

## Project Structure

```text
societal project/
├── docs/                   # PRD, architecture, DB design, API spec, roadmap, ADRs, progress
├── frontend/               # React + Vite + TypeScript + Tailwind CSS application
├── backend/                # Node.js + Express + TypeScript + Prisma REST API
├── .env.example            # Root reference for environment variables
├── .gitignore
├── .prettierrc.json
└── README.md
```

---

## Prerequisites

- **Node.js** `>= 20` (tested on `v26.7.0`)
- **npm** `>= 10` (on Windows PowerShell with restricted execution policy, run `npm.cmd`)
- **PostgreSQL** database and **Supabase** project (required starting Phase 2 for live DB/Auth)

---

## Setup & Installation

### 1. Backend Setup

```powershell
cd backend
npm.cmd install
copy .env.example .env
# Edit backend/.env with your PostgreSQL DATABASE_URL / DIRECT_URL and Supabase credentials
npx.cmd prisma generate
npm.cmd run dev
```

The backend runs on `http://localhost:4000` by default. Health check: `GET http://localhost:4000/health`.

### 2. Frontend Setup

```powershell
cd frontend
npm.cmd install
copy .env.example .env
# Edit frontend/.env with VITE_API_BASE_URL, VITE_SUPABASE_URL, and VITE_SUPABASE_ANON_KEY
npm.cmd run dev
```

The frontend runs on `http://localhost:5173` by default.

---

## Available Scripts

### Backend (`backend/`)
- `npm.cmd run dev` — Start development server with `tsx watch`
- `npm.cmd run build` — Compile TypeScript to `dist/`
- `npm.cmd start` — Run compiled `dist/server.js`
- `npm.cmd run typecheck` — TypeScript strict typecheck
- `npm.cmd run lint` — ESLint check
- `npm.cmd run prisma:generate` — Generate Prisma Client
- `npm.cmd run prisma:deploy` — Apply production migrations (`prisma migrate deploy`)
- `npm.cmd run prisma:seed` — Seed initial categories and explicitly flagged `isDemo = true` partners
- `npm.cmd test` — Run backend test suite (`29/29` passing)

### Frontend (`frontend/`)
- `npm.cmd run dev` — Start Vite development server
- `npm.cmd run build` — Typecheck + Vite production build (`dist/`)
- `npm.cmd run typecheck` — TypeScript strict typecheck
- `npm.cmd run lint` — ESLint check
- `npm.cmd run preview` — Preview production build locally
- `npm.cmd test` — Run frontend test suite (`23/23` passing)

*(Production SPA rewrites for Vercel and Netlify are included in [`frontend/vercel.json`](./frontend/vercel.json) and [`frontend/public/_redirects`](./frontend/public/_redirects).)*

---

## Documentation

See [`docs/`](./docs/):
- [`docs/PRD.md`](./docs/PRD.md)
- [`docs/SYSTEM_ARCHITECTURE.md`](./docs/SYSTEM_ARCHITECTURE.md)
- [`docs/DATABASE_DESIGN.md`](./docs/DATABASE_DESIGN.md)
- [`docs/API_SPECIFICATION.md`](./docs/API_SPECIFICATION.md)
- [`docs/IMPLEMENTATION_ROADMAP.md`](./docs/IMPLEMENTATION_ROADMAP.md)
- [`docs/DECISIONS.md`](./docs/DECISIONS.md)
- [`docs/PROGRESS.md`](./docs/PROGRESS.md)
- [`docs/DEPLOYMENT_GUIDE.md`](./docs/DEPLOYMENT_GUIDE.md)
- [`docs/FINAL_VERIFICATION.md`](./docs/FINAL_VERIFICATION.md)
