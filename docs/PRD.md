# Product Requirements Document (PRD)
## E-Cycle – Smart E-Waste Collection, Disposal and Management Platform

**Project Type:** CSE Societal Mini-Project — BMS Institute of Technology and Management (BMSIT&M)  
**Version:** 1.0  
**Last Updated:** 2026-12-16  
**Repository:** `ECOVOLT` (`vinayaksiddhi/ECOVOLT`)

---

## 1. Project Overview

**E-Cycle** is a web-based coordination and information platform designed to make electronic waste (e-waste) collection, disposal, and management transparent, structured, and accessible. The platform connects citizens seeking to responsibly dispose of electronic items with authorised e-waste recyclers and collection partners, while giving administrators full lifecycle visibility, partner verification controls, and database-backed analytics.

> **Platform Boundary & Compliance Notice:**  
> E-Cycle is strictly a **coordination and information platform**. It does not independently collect, transport, dismantle, recycle, or legally certify e-waste. Physical collection, handover, processing, and disposal are carried out exclusively by authorised external partners. A request must **never** be marked as recycled or disposed merely because a citizen submitted a request.

---

## 2. Problem Statement

Urban households and students accumulate obsolete or damaged electronics (laptops, phones, chargers, monitors, printers, batteries) due to:
1. Lack of clear, item-specific preparation and safe-handling guidance before disposal (especially for lithium-ion and other batteries).
2. Difficulty discovering verified, authorised nearby collection/recycling partners and knowing which categories each partner accepts.
3. Absence of transparent tracking from disposal request submission through pickup scheduling, physical handover, and processing updates.
4. Fragmented records for administrators trying to verify partners and monitor collection volumes using reliable, non-fabricated data.

---

## 3. Proposed Solution

E-Cycle provides a unified full-stack web platform with three role-isolated portals:
- **Citizen Portal:** Register/log in, register e-waste items (with photos and approximate location), read category-specific disposal guides (including separate battery disposal guidance), browse/filter verified recyclers on an interactive map and directory, submit pickup or drop-off requests, and track every status change in a timestamped timeline.
- **Recycler / Authorised Partner Portal:** Review incoming requests, accept or reject (with mandatory reason), schedule pickups, confirm physical handover/receipt, record disposal/processing details, and maintain partner profile and accepted categories.
- **Administrator Portal:** Verify or reject partner registrations, provision/manage recycler accounts and user status, manage e-waste categories and disposal guidance, monitor all requests and disposal records, and view real-time PostgreSQL-backed analytics.

---

## 4. Project Objectives

1. Provide accessible, accurate item-wise and battery-specific disposal instructions.
2. Enable citizens to discover verified authorised recyclers by category, location, and pickup/drop-off support.
3. Enforce a validated, auditable request lifecycle (`Submitted` → `Completed` / `Rejected` / `Cancelled`) with full actor-attributed status history.
4. Implement strict backend role-based access control (RBAC) across Citizen, Recycler, and Admin portals.
5. Demonstrate clean relational database design and real end-to-end PostgreSQL + Prisma persistence suitable for a DBMS-oriented CSE societal mini-project.

---

## 5. Target Audience & User Personas

### Persona 1: Aarav (Citizen / College Student)
- **Need:** Wants to dispose of an old laptop, broken phone charger, and swollen power bank safely without tossing them into household trash.
- **Pain Points:** Unsure how to wipe data/handle damaged batteries; does not know which nearby centre accepts small accessories.
- **Goal:** Read clear prep steps, pick a verified partner offering pickup or drop-off near campus, and track when handover is confirmed.

### Persona 2: Priya (Authorised Recycler Operations Coordinator)
- **Need:** Manage incoming citizen disposal requests efficiently without phone/WhatsApp chaos.
- **Pain Points:** Receives unsupported items, missing item details, or unclear pickup locations.
- **Goal:** Review item photo/category upfront, accept eligible requests, schedule pickup slots, confirm physical handover, and log processing updates.

### Persona 3: Dr. Rao / Municipal Coordinator (Platform Administrator)
- **Need:** Ensure only legitimate, verified partners appear as verified on the platform and monitor disposal operations.
- **Pain Points:** Unverified listings, stale statuses, and unsubstantiated environmental claims.
- **Goal:** Verify partner credentials, manage categories and user accounts, audit disposal records, and view accurate PostgreSQL metrics.

---

## 6. Feature Classification (MoSCoW)

### Must Have (MVP Core)
- **M1:** Supabase Auth integration (register, login, logout, session persistence, password recovery) with backend-enforced RBAC (`CITIZEN`, `RECYCLER`, `ADMIN`).
- **M2:** Public registration strictly restricted to `CITIZEN`; authorised admin provisioning for `RECYCLER`/`ADMIN`.
- **M3:** E-waste item registration (10 core categories including a separate Battery pathway) with validated image upload to Supabase Storage and approximate location selection (Leaflet + OpenStreetMap).
- **M4:** Category-wise Disposal Guide with item description, safe handling, preparation steps, disposal route, and special precautions (distinct battery pathway).
- **M5:** Authorised Recycler Directory with search, category/city/service-mode filters, OpenStreetMap view, verification badges, and explicit demo-record labelling.
- **M6:** Disposal request submission (pickup or drop-off based on partner capability, preferred date) and eligible cancellation by citizen.
- **M7:** Validated state-machine lifecycle (`SUBMITTED` → `UNDER_REVIEW` → `ACCEPTED` → `PICKUP_SCHEDULED` → `COLLECTED` → `RECEIVED` → `PROCESSING` → `COMPLETED`, plus `REJECTED` and `CANCELLED`).
- **M8:** Request tracking timeline (`StatusHistory`) showing status, timestamp, actor role/name, and remarks.
- **M9:** Recycler portal for incoming requests, accept/reject with reason, pickup scheduling, physical handover confirmation, and `DisposalRecord` updates.
- **M10:** Admin portal for user management, partner verification approval/rejection, category management, request monitoring, disposal record review, and real PostgreSQL analytics.
- **M11:** In-app notification feed persisted in PostgreSQL on key lifecycle & verification events.

### Should Have
- **S1:** Interactive Leaflet map picker for setting item/partner approximate coordinates and viewing partner locations.
- **S2:** CSV export of admin disposal records and analytics summary.
- **S3:** Rich filtering & pagination on all dashboard tables (requests, users, partners, disposal records).
- **S4:** Rate limiting on auth, upload, and write endpoints + structured audit trail in `StatusHistory`.

### Could Have
- **C1:** Email notification hooks triggered on request status changes (if SMTP/Supabase email template is configured).
- **C2:** Printable handover summary view for completed requests.

### Future Scope
- **F1:** Route optimization for multi-pickup scheduling.
- **F2:** Integration with government CPCB/SPCB recycler registries via verified APIs.
- **F3:** Native mobile app for field pickup drivers with QR handover scanning.
- **F4:** Verified weight-based impact methodology certified by partner weighbridge slips.

---

## 7. Functional Requirements

### FR-1: Authentication & Access Control
- **FR-1.1:** Citizens can register via `/register` with email, password, and full name. The backend creates/syncs `User` with `role = CITIZEN` and `Profile`. Any attempt to pass `role: "ADMIN"` or `role: "RECYCLER"` in public registration MUST be ignored or rejected with `403`/`400`.
- **FR-1.2:** Users log in via Supabase Auth (`/login`) and are redirected by verified backend role to `/dashboard` (`CITIZEN`), `/recycler` (`RECYCLER`), or `/admin` (`ADMIN`).
- **FR-1.3:** Users can request a password reset email and update their profile details.
- **FR-1.4:** Every backend API endpoint (except public read endpoints and health check) MUST validate the Supabase JWT and check the user's database role and `isActive` flag.

### FR-2: E-Waste Item Registration & Image Upload
- **FR-2.1:** Authenticated citizens can register e-waste items with: category, item name, quantity (`>= 1`), description, condition (`WORKING`, `PARTIALLY_WORKING`, `NON_WORKING`, `DAMAGED`), approximate address/coordinates, and optional/validated image.
- **FR-2.2:** Image uploads MUST be validated server-side for MIME type (`image/jpeg`, `image/png`, `image/webp`) and file size (`<= 5 MB`) before storing in Supabase Storage.
- **FR-2.3:** Selecting a battery category (`isBatteryCategory = true`) MUST surface a prominent separate battery-handling notice and pathway warning.

### FR-3: Category-Wise Disposal Guide
- **FR-3.1:** Publicly accessible on `/disposal-guide` and inside the User Dashboard.
- **FR-3.2:** Displays database-stored `EwasteCategory` records including description, safe handling instructions, preparation before disposal, disposal route, and special precautions.
- **FR-3.3:** Batteries have an explicitly separated disposal pathway card/section warning against general bin disposal or crushing/puncturing.

### FR-4: Recycler Directory & Verification Transparency
- **FR-4.1:** Publicly browsable and searchable directory (`/recyclers`) backed by PostgreSQL `Partner` + `PartnerCategory`.
- **FR-4.2:** Supports filtering by accepted category, city/service area, pickup availability, drop-off availability, and verification status.
- **FR-4.3:** Only partners with `verificationStatus = VERIFIED` display a "Verified Partner" badge. Unverified partners are labelled `Pending Verification` and cannot receive live disposal requests.
- **FR-4.4:** Seeded demonstration partners MUST carry `isDemo = true` and be visibly badged `Demo Partner` in the UI so demo records are never confused with real authorised entities.

### FR-5: Disposal Request Submission & Lifecycle
- **FR-5.1:** Citizens select a registered item (or register one inline in the request wizard), select an active **verified** partner accepting that item's category, choose `PICKUP` or `DROPOFF` (restricted to what the partner supports), choose a preferred date (today or future), and submit.
- **FR-5.2:** Initial status is always `SUBMITTED`. Submitting a request creates `EwasteRequest` + initial `StatusHistory` + `Notification` for the partner in a single database transaction.
- **FR-5.3:** Citizens can cancel their own request ONLY when status is `SUBMITTED`, `UNDER_REVIEW`, `ACCEPTED`, or `PICKUP_SCHEDULED` (before `COLLECTED`/`RECEIVED`).
- **FR-5.4:** Recyclers can only access requests assigned to their own `Partner` profile.
- **FR-5.5:** Allowed transitions (enforced server-side):
  - `SUBMITTED` → `UNDER_REVIEW`, `ACCEPTED`, `REJECTED` (reason required), `CANCELLED` (citizen/admin)
  - `UNDER_REVIEW` → `ACCEPTED`, `REJECTED` (reason required), `CANCELLED` (citizen/admin)
  - `ACCEPTED` → `PICKUP_SCHEDULED` (requires `PickupSchedule` for `PICKUP` mode), `RECEIVED` (allowed directly for `DROPOFF` handover confirmation), `CANCELLED` (citizen/admin)
  - `PICKUP_SCHEDULED` → `COLLECTED`, `CANCELLED` (citizen/admin)
  - `COLLECTED` → `RECEIVED`
  - `RECEIVED` → `PROCESSING`, `COMPLETED`
  - `PROCESSING` → `COMPLETED`
  - Terminal states (`REJECTED`, `COMPLETED`, `CANCELLED`) permit no further transitions.
- **FR-5.6:** Confirming handover (`RECEIVED` / `PROCESSING` / `COMPLETED`) creates/updates a `DisposalRecord` with actual quantity, processing notes, and outcome status.

### FR-6: Request Tracking & Notifications
- **FR-6.1:** Request detail pages display the ordered `StatusHistory` timeline (status, timestamp, actor name & role, remarks).
- **FR-6.2:** Status changes and partner verification updates create persisted `Notification` records viewable and markable as read by the recipient user.

### FR-7: Admin Management & Analytics
- **FR-7.1:** Admin can list/search users, activate/deactivate user accounts, and provision `RECYCLER` accounts linked to a `Partner` record.
- **FR-7.2:** Admin can verify, reject, or suspend `Partner` records with remarks.
- **FR-7.3:** Admin can create/edit/toggle `EwasteCategory` entries (including disposal guide fields and `isBatteryCategory`).
- **FR-7.4:** Admin can view all requests, disposal records, and system settings/status summary.
- **FR-7.5:** Analytics dashboard queries PostgreSQL directly for: total users, total requests, pending requests, completed handovers, requests by category, monthly request trends, and partner activity. No invented CO₂ or tree-saved numbers are shown.

---

## 8. Non-Functional Requirements

- **Security:** Helmet headers, strict CORS allowlist, Zod validation on all inputs, parameterized queries via Prisma, rate limiting on auth/write/upload routes, zero service-role keys in frontend bundle, audit log via `StatusHistory`.
- **Performance:** Indexed foreign keys and status/date columns; paginated list endpoints (default 20, max 100); target API p95 response `< 300ms` under normal mini-project load.
- **Reliability:** Multi-step state changes (request + history + notification; handover + disposal record + history) wrapped in `prisma.$transaction`.
- **Usability & Accessibility:** WCAG AA color contrast (deep forest green `#14532D` / emerald `#10B981` on off-white `#F8FAF9` / white `#FFFFFF` with dark charcoal `#1E293B` text), keyboard-accessible forms/modals, semantic labels, responsive layout (`360px` mobile to `1440px` desktop), loading skeletons, empty states, and clear error banners.

---

## 9. User Stories & Acceptance Criteria (Summary)

| ID | Role | User Story | Key Acceptance Criteria |
|----|------|------------|-------------------------|
| US-01 | Citizen | Register & log in securely | Account saved in Supabase Auth + PostgreSQL `User`/`Profile` with `CITIZEN` role; persists across page reload. |
| US-02 | Citizen | Register item with photo & battery warning | Item saved in `EwasteItem`; invalid file >5MB or non-image rejected; battery category shows separate guidance. |
| US-03 | Citizen | Find verified recycler & submit request | Only `VERIFIED` partners supporting selected category appear as selectable; pickup/drop-off restricted by partner flags; initial status `SUBMITTED`. |
| US-04 | Citizen | Track request timeline & cancel early | Timeline shows every transition with timestamp/actor/remarks; cancel succeeds before collection and fails after `COLLECTED`. |
| US-05 | Recycler | Review, accept/reject, schedule & confirm handover | Reject requires reason; pickup scheduling creates `PickupSchedule`; handover creates/updates `DisposalRecord`; invalid transitions return `400`/`409`. |
| US-06 | Admin | Verify partners & manage categories | Partner verification status persists; unverified partners cannot receive requests; analytics match live DB counts. |

---

## 10. Error Handling, Assumptions, Constraints & Success Criteria

- **Error Handling:** Consistent JSON error shape `{ error: { code, message, details? } }` with proper HTTP codes (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`). Never leak stack traces or credentials in production responses.
- **Assumptions & Constraints:**
  - OpenStreetMap tiles used via Leaflet with proper attribution and low-volume compliant usage; zero paid mapping APIs.
  - Supabase project provides PostgreSQL, Auth, and Storage credentials via `.env` (never committed).
- **Project Success Criteria:**
  1. Complete end-to-end Citizen → Recycler → Admin workflow passes against real PostgreSQL & Supabase Auth/Storage.
  2. All unauthorized role escalations, cross-partner accesses, and invalid state transitions are blocked server-side.
  3. Refreshing any page preserves persisted state from PostgreSQL.
  4. All Phase 6 tests and Phase 7 production build checks pass with documented evidence.
