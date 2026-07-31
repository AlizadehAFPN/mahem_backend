-- AlterEnum
ALTER TYPE "ListingStatus" ADD VALUE 'ARCHIVED';

-- AlterTable
ALTER TABLE "Advertisement" ADD COLUMN     "expiresAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "AdExpirySetting" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "expiryDays" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "AdExpirySetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Advertisement_status_expiresAt_idx" ON "Advertisement"("status", "expiresAt");

-- AddForeignKey
ALTER TABLE "AdExpirySetting" ADD CONSTRAINT "AdExpirySetting_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
