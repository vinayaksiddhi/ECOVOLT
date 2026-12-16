# Database Design
## E-Cycle – Smart E-Waste Collection, Disposal and Management Platform

**Database Engine:** PostgreSQL  
**ORM:** Prisma ORM (`backend/prisma/schema.prisma`)  
**Version:** 1.0  
**Last Updated:** 2026-12-16

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o| Profile : "has"
    User ||--o| Partner : "operates (if RECYCLER)"
    User ||--o{ EwasteItem : "registers"
    User ||--o{ EwasteRequest : "submits"
    User ||--o{ StatusHistory : "performs"
    User ||--o{ DisposalRecord : "confirms"
    User ||--o{ Notification : "receives"
    User ||--o{ Partner : "verifies (if ADMIN)"

    EwasteCategory ||--o{ EwasteItem : "categorizes"
    EwasteCategory ||--o{ PartnerCategory : "accepted in"
    Partner ||--o{ PartnerCategory : "accepts"

    EwasteItem ||--o{ EwasteRequest : "disposed via"
    Partner ||--o{ EwasteRequest : "handles"

    EwasteRequest ||--o| PickupSchedule : "scheduled by"
    EwasteRequest ||--o{ StatusHistory : "tracks"
    EwasteRequest ||--o| DisposalRecord : "documented by"
    EwasteRequest ||--o{ Notification : "triggers"
    Partner ||--o{ PickupSchedule : "executes"
    Partner ||--o{ DisposalRecord : "issues"
```

---

## 2. Enums

- **`UserRole`**: `CITIZEN`, `RECYCLER`, `ADMIN`
- **`ItemCondition`**: `WORKING`, `PARTIALLY_WORKING`, `NON_WORKING`, `DAMAGED`
- **`VerificationStatus`**: `PENDING`, `VERIFIED`, `REJECTED`, `SUSPENDED`
- **`CollectionMode`**: `PICKUP`, `DROPOFF`
- **`RequestStatus`**: `SUBMITTED`, `UNDER_REVIEW`, `ACCEPTED`, `REJECTED`, `PICKUP_SCHEDULED`, `COLLECTED`, `RECEIVED`, `PROCESSING`, `COMPLETED`, `CANCELLED`
- **`ScheduleStatus`**: `SCHEDULED`, `RESCHEDULED`, `COMPLETED`, `CANCELLED`
- **`DisposalOutcome`**: `HANDED_OVER`, `PROCESSING`, `RECYCLED`, `REFURBISHED`, `SAFELY_DISPOSED`
- **`NotificationType`**: `REQUEST_UPDATE`, `PARTNER_VERIFICATION`, `SYSTEM`

---

## 3. Table Specifications

### 3.1 `User` (`users`)
Stores core application account identity synced with Supabase Auth (`id` equals Supabase Auth UUID).

| Column | Type | Constraints / Key | Description |
|--------|------|-------------------|-------------|
| `id` | `UUID` | PK | Matches Supabase Auth `auth.users.id` |
| `email` | `VARCHAR(255)` | UNIQUE, NOT NULL | User email |
| `role` | `UserRole` | NOT NULL, DEFAULT `CITIZEN` | Authoritative RBAC role |
| `isActive` | `BOOLEAN` | NOT NULL, DEFAULT `true` | Soft account enable/disable |
| `isDemo` | `BOOLEAN` | NOT NULL, DEFAULT `false` | Flags seeded demo accounts |
| `createdAt` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` | Creation timestamp |
| `updatedAt` | `TIMESTAMPTZ` | NOT NULL, `@updatedAt` | Last update timestamp |

- **Indexes:** `idx_users_role (role)`, `idx_users_is_active (isActive)`.

---

### 3.2 `Profile` (`profiles`)
Stores personal and default contact/location details for a user.

| Column | Type | Constraints / Key | Description |
|--------|------|-------------------|-------------|
| `id` | `UUID` | PK, DEFAULT `uuid()` | Profile ID |
| `userId` | `UUID` | UNIQUE, FK → `users.id` (ON DELETE CASCADE) | Owning user |
| `fullName` | `VARCHAR(120)` | NOT NULL | Display/contact name |
| `phone` | `VARCHAR(20)` | NULL | Contact phone |
| `addressLine` | `VARCHAR(255)` | NULL | Street/area address |
| `city` | `VARCHAR(100)` | NULL | City |
| `state` | `VARCHAR(100)` | NULL | State |
| `postalCode` | `VARCHAR(20)` | NULL | PIN/ZIP code |
| `latitude` | `DOUBLE PRECISION` | NULL | Approximate latitude |
| `longitude` | `DOUBLE PRECISION` | NULL | Approximate longitude |
| `createdAt` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` | Created timestamp |
| `updatedAt` | `TIMESTAMPTZ` | NOT NULL, `@updatedAt` | Updated timestamp |

---

### 3.3 `EwasteCategory` (`ewaste_categories`)
Stores e-waste categories and official category-wise disposal guide content.

| Column | Type | Constraints / Key | Description |
|--------|------|-------------------|-------------|
| `id` | `UUID` | PK, DEFAULT `uuid()` | Category ID |
| `name` | `VARCHAR(100)` | UNIQUE, NOT NULL | Category name (e.g., Laptops, Batteries & Power Banks) |
| `slug` | `VARCHAR(100)` | UNIQUE, NOT NULL | URL-safe slug |
| `description` | `TEXT` | NOT NULL | Category overview |
| `isBatteryCategory` | `BOOLEAN` | NOT NULL, DEFAULT `false` | Flags separate battery disposal pathway |
| `handlingInstructions` | `TEXT` | NOT NULL | Safe handling guidance |
| `preparationSteps` | `TEXT` | NOT NULL | Pre-disposal preparation (e.g., data wipe, terminal taping) |
| `disposalRoute` | `TEXT` | NOT NULL | Recommended collection/disposal pathway |
| `specialPrecautions` | `TEXT` | NOT NULL | Safety warnings (swollen cells, sharp glass, etc.) |
| `isActive` | `BOOLEAN` | NOT NULL, DEFAULT `true` | Active in UI selectors |
| `sortOrder` | `INT` | NOT NULL, DEFAULT `0` | Display ordering |
| `createdAt` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` | Created timestamp |
| `updatedAt` | `TIMESTAMPTZ` | NOT NULL, `@updatedAt` | Updated timestamp |

- **Indexes:** `idx_categories_active_order (isActive, sortOrder)`.

---

### 3.4 `EwasteItem` (`ewaste_items`)
Stores citizen-registered electronic items intended for disposal.

| Column | Type | Constraints / Key | Description |
|--------|------|-------------------|-------------|
| `id` | `UUID` | PK, DEFAULT `uuid()` | Item ID |
| `userId` | `UUID` | FK → `users.id` (ON DELETE RESTRICT) | Owner citizen |
| `categoryId` | `UUID` | FK → `ewaste_categories.id` (ON DELETE RESTRICT) | Item category |
| `itemName` | `VARCHAR(150)` | NOT NULL | Item title/model |
| `quantity` | `INT` | NOT NULL, CHECK (`quantity >= 1`) | Unit count |
| `description` | `TEXT` | NOT NULL | Condition/details notes |
| `condition` | `ItemCondition` | NOT NULL | Physical state |
| `imagePath` | `VARCHAR(500)` | NULL | Supabase Storage object path |
| `imageUrl` | `VARCHAR(1000)` | NULL | Accessible image URL |
| `approxAddress` | `VARCHAR(255)` | NOT NULL | Approximate location text |
| `latitude` | `DOUBLE PRECISION` | NULL | Approximate latitude |
| `longitude` | `DOUBLE PRECISION` | NULL | Approximate longitude |
| `createdAt` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` | Created timestamp |
| `updatedAt` | `TIMESTAMPTZ` | NOT NULL, `@updatedAt` | Updated timestamp |

- **Indexes:** `idx_items_user_created (userId, createdAt)`, `idx_items_category (categoryId)`.

---

### 3.5 `Partner` (`partners`)
Stores authorised recycler / collection partner profiles and verification state.

| Column | Type | Constraints / Key | Description |
|--------|------|-------------------|-------------|
| `id` | `UUID` | PK, DEFAULT `uuid()` | Partner ID |
| `userId` | `UUID` | UNIQUE, FK → `users.id` (ON DELETE RESTRICT) | Linked recycler account |
| `organizationName` | `VARCHAR(180)` | NOT NULL | Legal/organisation name |
| `registrationNumber` | `VARCHAR(100)` | NULL | Authorisation/registration reference |
| `email` | `VARCHAR(255)` | NOT NULL | Partner contact email |
| `phone` | `VARCHAR(20)` | NOT NULL | Partner contact phone |
| `address` | `VARCHAR(255)` | NOT NULL | Facility street address |
| `city` | `VARCHAR(100)` | NOT NULL | City |
| `state` | `VARCHAR(100)` | NOT NULL | State |
| `postalCode` | `VARCHAR(20)` | NOT NULL | Postal code |
| `latitude` | `DOUBLE PRECISION` | NULL | Facility latitude |
| `longitude` | `DOUBLE PRECISION` | NULL | Facility longitude |
| `serviceAreas` | `TEXT[]` | NOT NULL, DEFAULT `{}` | Served localities/cities |
| `supportsPickup` | `BOOLEAN` | NOT NULL, DEFAULT `false` | Offers doorstep pickup |
| `supportsDropoff` | `BOOLEAN` | NOT NULL, DEFAULT `true` | Offers facility drop-off |
| `operatingHours` | `VARCHAR(150)` | NULL | Working hours |
| `verificationStatus` | `VerificationStatus` | NOT NULL, DEFAULT `PENDING` | Admin verification state |
| `verificationRemarks` | `TEXT` | NULL | Admin review notes |
| `verifiedAt` | `TIMESTAMPTZ` | NULL | Verification timestamp |
| `verifiedById` | `UUID` | NULL, FK → `users.id` (ON DELETE SET NULL) | Verifying admin |
| `isDemo` | `BOOLEAN` | NOT NULL, DEFAULT `false` | Flags demo partner record |
| `isActive` | `BOOLEAN` | NOT NULL, DEFAULT `true` | Active status |
| `createdAt` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` | Created timestamp |
| `updatedAt` | `TIMESTAMPTZ` | NOT NULL, `@updatedAt` | Updated timestamp |

- **Indexes:** `idx_partners_verification_city (verificationStatus, city)`, `idx_partners_active (isActive)`.

---

### 3.6 `PartnerCategory` (`partner_categories`)
Join table mapping which e-waste categories each partner accepts.

| Column | Type | Constraints / Key | Description |
|--------|------|-------------------|-------------|
| `id` | `UUID` | PK, DEFAULT `uuid()` | Record ID |
| `partnerId` | `UUID` | FK → `partners.id` (ON DELETE CASCADE) | Partner |
| `categoryId` | `UUID` | FK → `ewaste_categories.id` (ON DELETE CASCADE) | Accepted category |
| `notes` | `VARCHAR(255)` | NULL | Category-specific acceptance notes |
| `createdAt` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` | Created timestamp |

- **Constraints:** `UNIQUE (partnerId, categoryId)`.
- **Indexes:** `idx_partner_categories_category (categoryId)`.

---

### 3.7 `EwasteRequest` (`ewaste_requests`)
Core transactional table connecting a citizen's `EwasteItem` with a verified `Partner`.

| Column | Type | Constraints / Key | Description |
|--------|------|-------------------|-------------|
| `id` | `UUID` | PK, DEFAULT `uuid()` | Request ID |
| `requestNumber` | `VARCHAR(30)` | UNIQUE, NOT NULL | Human-readable code (e.g. `ECY-2026-0001`) |
| `userId` | `UUID` | FK → `users.id` (ON DELETE RESTRICT) | Requesting citizen |
| `itemId` | `UUID` | FK → `ewaste_items.id` (ON DELETE RESTRICT) | Item being disposed |
| `partnerId` | `UUID` | FK → `partners.id` (ON DELETE RESTRICT) | Selected verified partner |
| `collectionMode` | `CollectionMode` | NOT NULL | `PICKUP` or `DROPOFF` |
| `preferredDate` | `DATE` | NOT NULL | Citizen's preferred date |
| `pickupAddress` | `VARCHAR(255)` | NULL | Address if `PICKUP` |
| `latitude` | `DOUBLE PRECISION` | NULL | Pickup latitude |
| `longitude` | `DOUBLE PRECISION` | NULL | Pickup longitude |
| `userNotes` | `TEXT` | NULL | Additional notes from citizen |
| `status` | `RequestStatus` | NOT NULL, DEFAULT `SUBMITTED` | Controlled lifecycle status |
| `rejectionReason` | `TEXT` | NULL | Required when `REJECTED` |
| `cancellationReason` | `TEXT` | NULL | Optional/recorded when `CANCELLED` |
| `createdAt` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` | Created timestamp |
| `updatedAt` | `TIMESTAMPTZ` | NOT NULL, `@updatedAt` | Last status update |

- **Indexes:** `idx_requests_user_status (userId, status)`, `idx_requests_partner_status (partnerId, status)`, `idx_requests_status_created (status, createdAt)`.

---

### 3.8 `PickupSchedule` (`pickup_schedules`)
Stores pickup slot and collector assignment for `PICKUP` requests.

| Column | Type | Constraints / Key | Description |
|--------|------|-------------------|-------------|
| `id` | `UUID` | PK, DEFAULT `uuid()` | Schedule ID |
| `requestId` | `UUID` | UNIQUE, FK → `ewaste_requests.id` (ON DELETE CASCADE) | Linked request |
| `partnerId` | `UUID` | FK → `partners.id` (ON DELETE RESTRICT) | Assigned partner |
| `scheduledDate` | `DATE` | NOT NULL | Confirmed pickup date |
| `timeSlot` | `VARCHAR(60)` | NOT NULL | e.g., `10:00 AM - 12:00 PM` |
| `collectorName` | `VARCHAR(120)` | NOT NULL | Assigned collector/driver name |
| `collectorPhone` | `VARCHAR(20)` | NOT NULL | Collector contact |
| `vehicleInfo` | `VARCHAR(100)` | NULL | Optional vehicle reference |
| `notes` | `TEXT` | NULL | Pickup instructions |
| `status` | `ScheduleStatus` | NOT NULL, DEFAULT `SCHEDULED` | Schedule status |
| `createdAt` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` | Created timestamp |
| `updatedAt` | `TIMESTAMPTZ` | NOT NULL, `@updatedAt` | Updated timestamp |

- **Indexes:** `idx_schedules_partner_date (partnerId, scheduledDate)`.

---

### 3.9 `StatusHistory` (`status_histories`)
Immutable audit log and user-facing tracking timeline for every request state transition.

| Column | Type | Constraints / Key | Description |
|--------|------|-------------------|-------------|
| `id` | `UUID` | PK, DEFAULT `uuid()` | History entry ID |
| `requestId` | `UUID` | FK → `ewaste_requests.id` (ON DELETE CASCADE) | Tracked request |
| `fromStatus` | `RequestStatus` | NULL | Previous status (`NULL` on initial creation) |
| `toStatus` | `RequestStatus` | NOT NULL | New status |
| `changedById` | `UUID` | FK → `users.id` (ON DELETE RESTRICT) | Actor user ID |
| `actorRole` | `UserRole` | NOT NULL | Actor role at transition time |
| `remarks` | `TEXT` | NULL | Human-readable transition notes |
| `createdAt` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` | Event timestamp |

- **Indexes:** `idx_status_history_request_created (requestId, createdAt)`.

---

### 3.10 `DisposalRecord` (`disposal_records`)
Stores verified handover and downstream processing details recorded by the authorised partner.

| Column | Type | Constraints / Key | Description |
|--------|------|-------------------|-------------|
| `id` | `UUID` | PK, DEFAULT `uuid()` | Record ID |
| `requestId` | `UUID` | UNIQUE, FK → `ewaste_requests.id` (ON DELETE RESTRICT) | Linked request |
| `partnerId` | `UUID` | FK → `partners.id` (ON DELETE RESTRICT) | Handling partner |
| `confirmedById` | `UUID` | FK → `users.id` (ON DELETE RESTRICT) | Partner user confirming handover |
| `handoverConfirmedAt` | `TIMESTAMPTZ` | NOT NULL | Physical handover timestamp |
| `actualQuantity` | `INT` | NOT NULL, CHECK (`actualQuantity >= 1`) | Confirmed unit count |
| `weightKg` | `DECIMAL(8,2)` | NULL, CHECK (`weightKg >= 0`) | Measured weight (optional, only if weighed) |
| `processingMethod` | `VARCHAR(150)` | NULL | e.g., Component dismantling & material recovery |
| `processingNotes` | `TEXT` | NULL | Partner processing remarks |
| `outcomeStatus` | `DisposalOutcome` | NOT NULL, DEFAULT `HANDED_OVER` | Verified processing outcome |
| `referenceCode` | `VARCHAR(80)` | NULL | Partner batch/manifest reference |
| `isVerifiedData` | `BOOLEAN` | NOT NULL, DEFAULT `true` | False for seeded demo records |
| `createdAt` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` | Created timestamp |
| `updatedAt` | `TIMESTAMPTZ` | NOT NULL, `@updatedAt` | Updated timestamp |

- **Indexes:** `idx_disposal_partner_date (partnerId, handoverConfirmedAt)`, `idx_disposal_outcome (outcomeStatus)`.

---

### 3.11 `Notification` (`notifications`)
Persisted notifications for citizens, recyclers, and admins.

| Column | Type | Constraints / Key | Description |
|--------|------|-------------------|-------------|
| `id` | `UUID` | PK, DEFAULT `uuid()` | Notification ID |
| `userId` | `UUID` | FK → `users.id` (ON DELETE CASCADE) | Recipient user |
| `requestId` | `UUID` | NULL, FK → `ewaste_requests.id` (ON DELETE SET NULL) | Optional related request |
| `title` | `VARCHAR(150)` | NOT NULL | Notification headline |
| `message` | `TEXT` | NOT NULL | Notification details |
| `type` | `NotificationType` | NOT NULL, DEFAULT `REQUEST_UPDATE` | Category of notification |
| `isRead` | `BOOLEAN` | NOT NULL, DEFAULT `false` | Read flag |
| `readAt` | `TIMESTAMPTZ` | NULL | Timestamp when read |
| `createdAt` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` | Created timestamp |

- **Indexes:** `idx_notifications_user_read_created (userId, isRead, createdAt)`.
