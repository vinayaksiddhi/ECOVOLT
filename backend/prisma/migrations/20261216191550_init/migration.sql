-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CITIZEN', 'RECYCLER', 'ADMIN');

-- CreateEnum
CREATE TYPE "ItemCondition" AS ENUM ('WORKING', 'PARTIALLY_WORKING', 'NON_WORKING', 'DAMAGED');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "CollectionMode" AS ENUM ('PICKUP', 'DROPOFF');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED', 'PICKUP_SCHEDULED', 'COLLECTED', 'RECEIVED', 'PROCESSING', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ScheduleStatus" AS ENUM ('SCHEDULED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DisposalOutcome" AS ENUM ('HANDED_OVER', 'PROCESSING', 'RECYCLED', 'REFURBISHED', 'SAFELY_DISPOSED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('REQUEST_UPDATE', 'PARTNER_VERIFICATION', 'SYSTEM');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'CITIZEN',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profiles" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "fullName" VARCHAR(120) NOT NULL,
    "phone" VARCHAR(20),
    "addressLine" VARCHAR(255),
    "city" VARCHAR(100),
    "state" VARCHAR(100),
    "postalCode" VARCHAR(20),
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ewaste_categories" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "description" TEXT NOT NULL,
    "isBatteryCategory" BOOLEAN NOT NULL DEFAULT false,
    "handlingInstructions" TEXT NOT NULL,
    "preparationSteps" TEXT NOT NULL,
    "disposalRoute" TEXT NOT NULL,
    "specialPrecautions" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ewaste_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ewaste_items" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "itemName" VARCHAR(150) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "condition" "ItemCondition" NOT NULL,
    "imagePath" VARCHAR(500),
    "imageUrl" VARCHAR(1000),
    "approxAddress" VARCHAR(255) NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ewaste_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partners" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "organizationName" VARCHAR(180) NOT NULL,
    "registrationNumber" VARCHAR(100),
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "address" VARCHAR(255) NOT NULL,
    "city" VARCHAR(100) NOT NULL,
    "state" VARCHAR(100) NOT NULL,
    "postalCode" VARCHAR(20) NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "serviceAreas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "supportsPickup" BOOLEAN NOT NULL DEFAULT false,
    "supportsDropoff" BOOLEAN NOT NULL DEFAULT true,
    "operatingHours" VARCHAR(150),
    "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verificationRemarks" TEXT,
    "verifiedAt" TIMESTAMPTZ(6),
    "verifiedById" UUID,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "partners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partner_categories" (
    "id" UUID NOT NULL,
    "partnerId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "notes" VARCHAR(255),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "partner_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ewaste_requests" (
    "id" UUID NOT NULL,
    "requestNumber" VARCHAR(30) NOT NULL,
    "userId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "partnerId" UUID NOT NULL,
    "collectionMode" "CollectionMode" NOT NULL,
    "preferredDate" DATE NOT NULL,
    "pickupAddress" VARCHAR(255),
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "userNotes" TEXT,
    "status" "RequestStatus" NOT NULL DEFAULT 'SUBMITTED',
    "rejectionReason" TEXT,
    "cancellationReason" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ewaste_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pickup_schedules" (
    "id" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "partnerId" UUID NOT NULL,
    "scheduledDate" DATE NOT NULL,
    "timeSlot" VARCHAR(60) NOT NULL,
    "collectorName" VARCHAR(120) NOT NULL,
    "collectorPhone" VARCHAR(20) NOT NULL,
    "vehicleInfo" VARCHAR(100),
    "notes" TEXT,
    "status" "ScheduleStatus" NOT NULL DEFAULT 'SCHEDULED',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "pickup_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "status_histories" (
    "id" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "fromStatus" "RequestStatus",
    "toStatus" "RequestStatus" NOT NULL,
    "changedById" UUID NOT NULL,
    "actorRole" "UserRole" NOT NULL,
    "remarks" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "status_histories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disposal_records" (
    "id" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "partnerId" UUID NOT NULL,
    "confirmedById" UUID NOT NULL,
    "handoverConfirmedAt" TIMESTAMPTZ(6) NOT NULL,
    "actualQuantity" INTEGER NOT NULL,
    "weightKg" DECIMAL(8,2),
    "processingMethod" VARCHAR(150),
    "processingNotes" TEXT,
    "outcomeStatus" "DisposalOutcome" NOT NULL DEFAULT 'HANDED_OVER',
    "referenceCode" VARCHAR(80),
    "isVerifiedData" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "disposal_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "requestId" UUID,
    "title" VARCHAR(150) NOT NULL,
    "message" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL DEFAULT 'REQUEST_UPDATE',
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_role" ON "users"("role");

-- CreateIndex
CREATE INDEX "idx_users_is_active" ON "users"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "profiles_userId_key" ON "profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ewaste_categories_name_key" ON "ewaste_categories"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ewaste_categories_slug_key" ON "ewaste_categories"("slug");

-- CreateIndex
CREATE INDEX "idx_categories_active_order" ON "ewaste_categories"("isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "idx_items_user_created" ON "ewaste_items"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "idx_items_category" ON "ewaste_items"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "partners_userId_key" ON "partners"("userId");

-- CreateIndex
CREATE INDEX "idx_partners_verification_city" ON "partners"("verificationStatus", "city");

-- CreateIndex
CREATE INDEX "idx_partners_active" ON "partners"("isActive");

-- CreateIndex
CREATE INDEX "idx_partner_categories_category" ON "partner_categories"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "partner_categories_partnerId_categoryId_key" ON "partner_categories"("partnerId", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "ewaste_requests_requestNumber_key" ON "ewaste_requests"("requestNumber");

-- CreateIndex
CREATE INDEX "idx_requests_user_status" ON "ewaste_requests"("userId", "status");

-- CreateIndex
CREATE INDEX "idx_requests_partner_status" ON "ewaste_requests"("partnerId", "status");

-- CreateIndex
CREATE INDEX "idx_requests_status_created" ON "ewaste_requests"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "pickup_schedules_requestId_key" ON "pickup_schedules"("requestId");

-- CreateIndex
CREATE INDEX "idx_schedules_partner_date" ON "pickup_schedules"("partnerId", "scheduledDate");

-- CreateIndex
CREATE INDEX "idx_status_history_request_created" ON "status_histories"("requestId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "disposal_records_requestId_key" ON "disposal_records"("requestId");

-- CreateIndex
CREATE INDEX "idx_disposal_partner_date" ON "disposal_records"("partnerId", "handoverConfirmedAt");

-- CreateIndex
CREATE INDEX "idx_disposal_outcome" ON "disposal_records"("outcomeStatus");

-- CreateIndex
CREATE INDEX "idx_notifications_user_read_created" ON "notifications"("userId", "isRead", "createdAt");

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ewaste_items" ADD CONSTRAINT "ewaste_items_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ewaste_items" ADD CONSTRAINT "ewaste_items_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ewaste_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partners" ADD CONSTRAINT "partners_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partners" ADD CONSTRAINT "partners_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_categories" ADD CONSTRAINT "partner_categories_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_categories" ADD CONSTRAINT "partner_categories_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ewaste_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ewaste_requests" ADD CONSTRAINT "ewaste_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ewaste_requests" ADD CONSTRAINT "ewaste_requests_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ewaste_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ewaste_requests" ADD CONSTRAINT "ewaste_requests_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickup_schedules" ADD CONSTRAINT "pickup_schedules_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ewaste_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickup_schedules" ADD CONSTRAINT "pickup_schedules_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_histories" ADD CONSTRAINT "status_histories_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ewaste_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_histories" ADD CONSTRAINT "status_histories_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disposal_records" ADD CONSTRAINT "disposal_records_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ewaste_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disposal_records" ADD CONSTRAINT "disposal_records_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disposal_records" ADD CONSTRAINT "disposal_records_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ewaste_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;
