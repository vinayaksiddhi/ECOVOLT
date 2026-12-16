# Architecture Decision Records (DECISIONS.md)
## E-Cycle – Smart E-Waste Collection, Disposal and Management Platform

---

## ADR-001: Separate `frontend/` and `backend/` Workspaces in Monorepo
- **Status:** Accepted (2026-12-16)
- **Context:** The project requires React + Vite on the frontend and Express.js + Prisma on the backend, with strict separation so secrets (`SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`) never leak to the browser.
- **Decision:** Organize the repo into `frontend/` and `backend/` directories (plus `docs/`), each with its own `package.json` and `tsconfig.json`.
- **Consequences:** Clear boundary between client and server, independent builds, simple deployment to separate or unified hosts.

## ADR-002: PostgreSQL `User.role` as Authoritative RBAC Source
- **Status:** Accepted (2026-12-16)
- **Context:** Supabase Auth handles identity and JWT issuance, while public registration must never allow users to self-assign `RECYCLER` or `ADMIN`.
- **Decision:** Validate Supabase JWT on every protected Express route, then look up `User` in PostgreSQL by `id` (`sub`) and enforce `User.role` and `User.isActive` server-side. Public `/auth/sync-profile` always assigns `CITIZEN`.
- **Consequences:** Client-tampered JWT metadata cannot escalate privileges; admins can disable accounts immediately in PostgreSQL.

## ADR-003: Backend-Mediated Image Upload to Supabase Storage
- **Status:** Accepted (2026-12-16)
- **Context:** E-waste item photos require strict file-type (`JPG`, `PNG`, `WEBP`) and size (`<= 5 MB`) enforcement.
- **Decision:** Route item image uploads through `POST /api/v1/uploads/item-image` using `multer` validation before storing in Supabase Storage via the backend service-role client.
- **Consequences:** Consistent server-side validation, rate limiting, and zero service-role key exposure in the browser.

## ADR-004: Explicit Request Lifecycle State Machine & Immutable `StatusHistory`
- **Status:** Accepted (2026-12-16)
- **Context:** Requests must never jump arbitrarily (e.g., straight from `SUBMITTED` to `COMPLETED`) or appear recycled upon submission.
- **Decision:** Implement a pure transition map in `backend/src/domain/requestLifecycle.ts` specifying allowed `(fromStatus, toStatus, actorRole, collectionMode)` rules, executed inside `prisma.$transaction` alongside `StatusHistory` and `Notification` inserts.
- **Consequences:** Guarantees auditability, prevents invalid transitions, and ensures timeline accuracy.

## ADR-005: OpenStreetMap + Leaflet Without Paid Mapping APIs
- **Status:** Accepted (2026-12-16)
- **Context:** The platform needs interactive location picking and partner map visualization without paid API keys.
- **Decision:** Use `leaflet` + `react-leaflet` with OpenStreetMap standard tile layer and attribution, allowing manual address + optional click-to-pin coordinates.
- **Consequences:** Zero billing dependency; works offline/gracefully if coordinates are omitted.

## ADR-006: Separate Battery Disposal Pathway & Non-Fabricated Analytics
- **Status:** Accepted (2026-12-16)
- **Context:** Batteries pose thermal/chemical hazards and require distinct guidance; societal platforms often invent unverified CO₂ metrics.
- **Decision:** Flag battery categories with `isBatteryCategory = true` for dedicated UI warnings/pathways, and restrict analytics strictly to observed PostgreSQL counts and partner-entered `DisposalRecord` values.
- **Consequences:** Scientifically honest reporting and safer citizen guidance.
