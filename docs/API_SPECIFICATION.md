# REST API Specification
## E-Cycle – Smart E-Waste Collection, Disposal and Management Platform

**Base URL:** `/api/v1` (plus `/health` at root)  
**Auth Header:** `Authorization: Bearer <supabase_access_token>`  
**Content-Type:** `application/json` (except `multipart/form-data` for `/uploads/item-image`)  
**Standard Error Shape:**
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable explanation",
    "details": []
  }
}
```

---

## 1. Health & Auth Endpoints

### `GET /health`
- **Purpose:** Database and service health check.
- **Auth:** Public (`None`)
- **200 Response:** `{ "status": "ok", "database": "connected", "timestamp": "ISO-8601" }`
- **503 Response:** `{ "error": { "code": "DB_UNAVAILABLE", "message": "Database connection failed" } }`

### `POST /api/v1/auth/sync-profile`
- **Purpose:** Sync newly registered Supabase Auth user into PostgreSQL `User` + `Profile`. Always enforces `role = CITIZEN`.
- **Auth:** Required (Bearer JWT from Supabase Auth) | **Roles:** Any newly signed-up user
- **Request Body:**
```json
{
  "fullName": "Aarav Sharma",
  "phone": "+919876543210",
  "city": "Bengaluru",
  "state": "Karnataka"
}
```
- **200/201 Response:** `{ "user": { "id": "...", "email": "...", "role": "CITIZEN", "profile": { ... } } }`
- **400/401/403 Errors:** `VALIDATION_ERROR`, `UNAUTHORIZED`, `ACCOUNT_DISABLED`

### `GET /api/v1/auth/me`
- **Purpose:** Fetch authoritative user, profile, and linked partner (if `RECYCLER`).
- **Auth:** Required | **Roles:** `CITIZEN`, `RECYCLER`, `ADMIN`
- **200 Response:** `{ "user": { "id": "...", "email": "...", "role": "...", "isActive": true, "profile": { ... }, "partner": null | { ... } } }`
- **401/403 Errors:** `UNAUTHORIZED`, `ACCOUNT_DISABLED`

### `PATCH /api/v1/auth/profile`
- **Purpose:** Update authenticated user's `Profile`.
- **Auth:** Required | **Roles:** `CITIZEN`, `RECYCLER`, `ADMIN`
- **Request Body:** `{ "fullName"?, "phone"?, "addressLine"?, "city"?, "state"?, "postalCode"?, "latitude"?, "longitude"? }`
- **200 Response:** `{ "profile": { ... } }`
- **400/401 Errors:** `VALIDATION_ERROR`, `UNAUTHORIZED`

---

## 2. E-Waste Categories & Disposal Guide

### `GET /api/v1/categories`
- **Purpose:** List e-waste categories and disposal instructions (`?activeOnly=true&search=...`).
- **Auth:** Public | **Roles:** Public
- **200 Response:** `{ "categories": [ { "id": "...", "name": "...", "slug": "...", "isBatteryCategory": false, "handlingInstructions": "...", "preparationSteps": "...", "disposalRoute": "...", "specialPrecautions": "..." } ] }`

### `GET /api/v1/categories/:slug`
- **Purpose:** Get single category disposal guide by slug.
- **Auth:** Public
- **404 Error:** `NOT_FOUND`

### `POST /api/v1/admin/categories`
- **Purpose:** Create a new e-waste category.
- **Auth:** Required | **Roles:** `ADMIN`
- **Request Body:** `{ "name", "slug", "description", "isBatteryCategory", "handlingInstructions", "preparationSteps", "disposalRoute", "specialPrecautions", "sortOrder"? }`
- **201 Response:** `{ "category": { ... } }`
- **400/403/409 Errors:** `VALIDATION_ERROR`, `FORBIDDEN`, `CONFLICT`

### `PATCH /api/v1/admin/categories/:id`
- **Purpose:** Update category details or toggle `isActive`.
- **Auth:** Required | **Roles:** `ADMIN`
- **200 Response:** `{ "category": { ... } }`
- **404 Error:** `NOT_FOUND`

---

## 3. File Uploads & E-Waste Items

### `POST /api/v1/uploads/item-image`
- **Purpose:** Validate and upload item photo (`JPG`/`PNG`/`WEBP`, max 5 MB) to Supabase Storage.
- **Auth:** Required | **Roles:** `CITIZEN`, `ADMIN`
- **Request Body:** `multipart/form-data` with field `image`
- **201 Response:** `{ "imagePath": "items/<userId>/<uuid>.jpg", "imageUrl": "https://..." }`
- **400/413/415 Errors:** `MISSING_FILE`, `FILE_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`

### `GET /api/v1/items`
- **Purpose:** List current citizen's registered e-waste items (`?page=1&limit=20&categoryId=...`).
- **Auth:** Required | **Roles:** `CITIZEN`
- **200 Response:** `{ "items": [ ... ], "pagination": { "page": 1, "limit": 20, "total": 5 } }`

### `POST /api/v1/items`
- **Purpose:** Register a new e-waste item in PostgreSQL.
- **Auth:** Required | **Roles:** `CITIZEN`
- **Request Body:**
```json
{
  "categoryId": "uuid",
  "itemName": "Dell Latitude E7470",
  "quantity": 1,
  "description": "Battery dead, screen intact",
  "condition": "NON_WORKING",
  "imagePath": "items/.../file.jpg",
  "imageUrl": "https://...",
  "approxAddress": "Yelahanka, Bengaluru",
  "latitude": 13.1007,
  "longitude": 77.5963
}
```
- **201 Response:** `{ "item": { ... } }`
- **400/404 Errors:** `VALIDATION_ERROR`, `CATEGORY_NOT_FOUND`

### `GET /api/v1/items/:id` / `DELETE /api/v1/items/:id`
- **Purpose:** Read or delete an item owned by the citizen (deletion blocked if linked to an active request).
- **Auth:** Required | **Roles:** `CITIZEN` (owner only)
- **403/404/409 Errors:** `FORBIDDEN`, `NOT_FOUND`, `ITEM_IN_USE`

---

## 4. Recycler Directory & Partner Profile

### `GET /api/v1/partners`
- **Purpose:** Public directory search/filter (`?search=&categoryId=&city=&pickup=&dropoff=&verifiedOnly=true&includeDemo=true`).
- **Auth:** Public
- **200 Response:** `{ "partners": [ { "id": "...", "organizationName": "...", "verificationStatus": "VERIFIED", "isDemo": true, "supportsPickup": true, "supportsDropoff": true, "categories": [ ... ] } ] }`

### `GET /api/v1/partners/:id`
- **Purpose:** Public detail profile of a partner.
- **Auth:** Public
- **404 Error:** `NOT_FOUND`

### `GET /api/v1/recycler/profile` & `PATCH /api/v1/recycler/profile`
- **Purpose:** Recycler views or updates their own partner facility profile, operating hours, service areas, pickup/drop-off flags, and accepted categories (`categoryIds`).
- **Auth:** Required | **Roles:** `RECYCLER`
- **403/404 Errors:** `FORBIDDEN`, `PARTNER_NOT_LINKED`

---

## 5. Disposal Requests, Schedules & Tracking

### `POST /api/v1/requests`
- **Purpose:** Citizen submits a disposal request (or item + request atomically) to a `VERIFIED` active partner accepting that category.
- **Auth:** Required | **Roles:** `CITIZEN`
- **Request Body:**
```json
{
  "itemId": "uuid",
  "partnerId": "uuid",
  "collectionMode": "PICKUP",
  "preferredDate": "2026-12-20",
  "pickupAddress": "BMSIT&M Main Gate, Yelahanka",
  "latitude": 13.1336,
  "longitude": 77.5674,
  "userNotes": "Available after 2 PM"
}
```
- **201 Response:** `{ "request": { "id": "...", "requestNumber": "ECY-2026-0001", "status": "SUBMITTED", ... } }`
- **400/403/404/422 Errors:** `VALIDATION_ERROR`, `PARTNER_NOT_VERIFIED`, `MODE_NOT_SUPPORTED`, `CATEGORY_NOT_ACCEPTED`, `INVALID_DATE`

### `GET /api/v1/requests/my`
- **Purpose:** List citizen's requests with item, partner, schedule, and latest status (`?status=&page=1&limit=20`).
- **Auth:** Required | **Roles:** `CITIZEN`

### `GET /api/v1/requests/:id`
- **Purpose:** Get full request details including `item`, `partner`, `pickupSchedule`, `statusHistory`, and `disposalRecord`.
- **Auth:** Required | **Roles:** `CITIZEN` (own only), `RECYCLER` (assigned partner only), `ADMIN` (all)
- **403/404 Errors:** `FORBIDDEN`, `NOT_FOUND`

### `POST /api/v1/requests/:id/cancel`
- **Purpose:** Citizen cancels an eligible request (`SUBMITTED`, `UNDER_REVIEW`, `ACCEPTED`, `PICKUP_SCHEDULED`).
- **Auth:** Required | **Roles:** `CITIZEN` (owner) or `ADMIN`
- **Request Body:** `{ "reason": "No longer needed" }`
- **409 Error:** `INVALID_STATE_TRANSITION`

### `GET /api/v1/recycler/requests`
- **Purpose:** List requests assigned to authenticated recycler's `Partner` (`?status=&collectionMode=&search=&page=1&limit=20`), including partner-wide `summary` counts and PII-masked citizen coordination fields.
- **Auth:** Required | **Roles:** `RECYCLER`

### `GET /api/v1/recycler/requests/:id`
- **Purpose:** Fetch single request assigned to the recycler's `Partner` with item, signed photo URL, schedule, disposal record, `statusHistory`, and PII-masked citizen details.
- **Auth:** Required | **Roles:** `RECYCLER` (assigned partner only)
- **403/404 Errors:** `FORBIDDEN`, `REQUEST_NOT_FOUND`, `PARTNER_NOT_LINKED`

### `PATCH /api/v1/recycler/requests/:id/status`
- **Purpose:** Verified active recycler advances request state using validated state machine (`UNDER_REVIEW`, `ACCEPTED`, `REJECTED`, `COLLECTED`, `RECEIVED`, `PROCESSING`, `COMPLETED`).
- **Auth:** Required | **Roles:** `RECYCLER` (verified active assigned partner only)
- **Request Body:**
```json
{
  "status": "REJECTED",
  "remarks": "Item category damaged beyond safe pickup",
  "rejectionReason": "Battery is visibly leaking",
  "disposalDetails": {
    "actualQuantity": 1,
    "weightKg": 2.4,
    "processingMethod": "Controlled battery containment",
    "processingNotes": "Sealed and logged",
    "outcomeStatus": "HANDED_OVER",
    "referenceCode": "MAN-2026-11"
  }
}
```
- **200 Response:** `{ "request": { ... }, "statusHistory": [ ... ], "disposalRecord": { ... } }`
- **400/403/409 Errors:** `VALIDATION_ERROR`, `FORBIDDEN`, `PARTNER_NOT_VERIFIED`, `INVALID_STATE_TRANSITION`, `REJECTION_REASON_REQUIRED`

### `PATCH /api/v1/recycler/requests/:id/disposal-record`
- **Purpose:** Update `DisposalRecord` metadata (`actualQuantity`, `weightKg`, `processingMethod`, `processingNotes`, `outcomeStatus`, `referenceCode`) while request is in `RECEIVED` or `PROCESSING`.
- **Auth:** Required | **Roles:** `RECYCLER` (verified active assigned partner only)
- **200 Response:** `{ "request": { ... }, "disposalRecord": { ... } }`
- **403/409 Errors:** `FORBIDDEN`, `PARTNER_NOT_VERIFIED`, `INVALID_STATE_TRANSITION`

### `POST /api/v1/recycler/requests/:id/schedule`
- **Purpose:** Schedule or reschedule pickup (`PICKUP` mode requests in `ACCEPTED` or `PICKUP_SCHEDULED` status).
- **Auth:** Required | **Roles:** `RECYCLER` (verified active assigned partner only)
- **Request Body:** `{ "scheduledDate": "2026-12-21", "timeSlot": "10:00 AM - 12:00 PM", "collectorName": "Ramesh K", "collectorPhone": "+919900112233", "vehicleInfo": "KA-01-AB-1234", "notes": "Call on arrival" }`
- **200 Response:** `{ "schedule": { ... }, "request": { "status": "PICKUP_SCHEDULED", ... } }`

### `GET /api/v1/recycler/schedules`
- **Purpose:** List pickup schedules assigned to the authenticated recycler's `Partner` (`?status=&from=&to=&page=1&limit=20`).
- **Auth:** Required | **Roles:** `RECYCLER`

---

## 6. Notifications

### `GET /api/v1/notifications`
- **Purpose:** List authenticated user's notifications (`?unreadOnly=false&page=1&limit=20`), ordered newest first, including `unreadCount` and `request` summary (`id`, `requestNumber`, `status`).
- **Auth:** Required | **Roles:** `CITIZEN`, `RECYCLER`, `ADMIN`
- **200 Response:** `{ "notifications": [ ... ], "unreadCount": 2, "pagination": { "page": 1, "limit": 20, "total": 2, "totalPages": 1 } }`

### `GET /api/v1/notifications/unread-count`
- **Purpose:** Fetch live unread notification count for the authenticated user.
- **Auth:** Required | **Roles:** `CITIZEN`, `RECYCLER`, `ADMIN`
- **200 Response:** `{ "unreadCount": 2 }`

### `PATCH /api/v1/notifications/:id/read`
- **Purpose:** Idempotently mark a single owned notification as read (`403 FORBIDDEN` for another user's notification, `404 NOTIFICATION_NOT_FOUND` if missing).
- **Auth:** Required | **Roles:** `CITIZEN`, `RECYCLER`, `ADMIN`
- **200 Response:** `{ "notification": { ... } }`

### `PATCH /api/v1/notifications/read-all`
- **Purpose:** Mark all unread notifications for the authenticated user as read.
- **Auth:** Required | **Roles:** `CITIZEN`, `RECYCLER`, `ADMIN`
- **200 Response:** `{ "updatedCount": 2 }`

---

## 7. Admin Endpoints

All endpoints under `/api/v1/admin/*` require `ADMIN` role (`403 FORBIDDEN` otherwise).

### `GET /api/v1/admin/users` & `PATCH /api/v1/admin/users/:id/status`
- **Purpose:** List/filter users (`?role=&search=&isActive=&page=1&limit=20`) hydrated with `authStatus` (`emailConfirmed`, `invitedAt`, `lastSignInAt`, `onboardingState`) and toggle `isActive` (blocks self-deactivation with `400 SELF_DEACTIVATION_FORBIDDEN`, cascades `Partner.isActive`).

### `POST /api/v1/admin/admins`
- **Purpose:** Invite or grant `ADMIN` access (strictly behind `ADMIN` RBAC; initial one-time bootstrap uses CLI script `npm.cmd run provision:admin`). For new accounts, sends a passwordless Supabase email invite (`inviteUserByEmail`) redirecting to `${APP_URL}/reset-password`; for existing unconflicted non-recycler, non-demo accounts, assigns `User(role = ADMIN)` + `Profile` and returns `authStatus`. Rolls back fresh auth invites on DB failure.
- **Request Body:** `{ "email": "...", "fullName": "...", "phone"?, "city"?, "state"? }`
- **201 Response:** `{ "user": { ..., "authStatus": { "emailConfirmed": false, "invitedAt": "...", "lastSignInAt": null, "onboardingState": "INVITATION_SENT" } }, "invitationSent": true }`

### `POST /api/v1/admin/users/:id/resend-invite`
- **Purpose:** Resend a passwordless Supabase email invite / signup confirmation link redirecting to `${APP_URL}/reset-password` for non-demo unconfirmed accounts (`409` if email already confirmed).
- **200 Response:** `{ "resent": true, "email": "...", "invitedAt": "..." }`

### `POST /api/v1/admin/recyclers`
- **Purpose:** Invite a new `RECYCLER` account via passwordless Supabase `inviteUserByEmail` redirecting to `${APP_URL}/reset-password` (creates `User(role = RECYCLER)` + `Profile` + `Partner(verificationStatus = PENDING)` + `PartnerCategory` links + notification; rolls back auth invite if DB fails). Never sets temporary passwords or bypasses Admin approval.
- **Request Body:** Partner details + operator `email`, `fullName`, `categoryIds`, `verificationRemarks?` (always initialised as `PENDING`).

### `GET /api/v1/admin/partners` & `PATCH /api/v1/admin/partners/:id/verify`
- **Purpose:** List all partners (`PENDING`, `VERIFIED`, `REJECTED`, `SUSPENDED`, `?isDemo=&search=`) hydrated with owner `authStatus` (`onboardingState`) and update `verificationStatus` + `verificationRemarks` (required when `REJECTED`/`SUSPENDED`), creating a `PARTNER_VERIFICATION` notification.

### `GET /api/v1/admin/categories`, `POST /api/v1/admin/categories`, `PATCH /api/v1/admin/categories/:id`
- **Purpose:** List active and inactive categories (`?search=&isActive=`), create new categories, or update guide instructions and `isActive` visibility (`409 CONFLICT` on duplicate name/slug).

### `GET /api/v1/admin/requests` & `GET /api/v1/admin/disposal-records`
- **Purpose:** Monitor all platform requests and disposal records with filters (`?status=&partnerId=&categoryId=&collectionMode=&outcomeStatus=&isVerifiedData=&from=&to=&search=`).

### `GET /api/v1/admin/analytics`
- **Purpose:** Real PostgreSQL aggregations:
  - `summary` (`totalUsers`, `activeUsers`, `citizenCount`, `recyclerCount`, `adminCount`, `totalRequests`, `pendingRequests`, `activeRequests`, `completedHandovers`, `rejectedRequests`, `cancelledRequests`, `verifiedPartners`, `pendingPartners`, `demoPartners`, `verifiedDisposalRecords`)
  - `requestsByCategory` (count per category)
  - `requestsByStatus` (count per `RequestStatus`)
  - `monthlyTrends` (requests grouped by `YYYY-MM`)
  - `partnerActivity` (requests handled and completed per partner)
  - `methodologyNote`: explicit statement that counts reflect verified DB records only, with no extrapolated CO₂/tree claims.

### `GET /api/v1/admin/system-status`
- **Purpose:** Returns backend `NODE_ENV`, live PostgreSQL connectivity status, `supabaseConfigured` boolean, and live entity table counts (zero secrets exposed).
