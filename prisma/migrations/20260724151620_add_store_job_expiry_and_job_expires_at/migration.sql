-- AlterTable
ALTER TABLE "Job" ADD COLUMN     "expiresAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "StoreExpirySetting" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "expiryDays" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "StoreExpirySetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobExpirySetting" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "expiryDays" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "JobExpirySetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Job_status_expiresAt_idx" ON "Job"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "Store_status_subscriptionExpiresAt_idx" ON "Store"("status", "subscriptionExpiresAt");

-- AddForeignKey
ALTER TABLE "StoreExpirySetting" ADD CONSTRAINT "StoreExpirySetting_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobExpirySetting" ADD CONSTRAINT "JobExpirySetting_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
