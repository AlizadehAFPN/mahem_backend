/*
  Warnings:

  - Added the required column `cityId` to the `Banner` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable: add nullable first so this doesn't fail against a Banner
-- table that already has rows (e.g. a banner uploaded via the admin panel
-- before this migration existed).
ALTER TABLE "Banner" ADD COLUMN     "cityId" TEXT;

-- Backfill any pre-existing banners onto the first city, so the column can
-- then be made required — a no-op on an empty table.
UPDATE "Banner" SET "cityId" = (SELECT id FROM "City" ORDER BY "createdAt" ASC LIMIT 1) WHERE "cityId" IS NULL;

ALTER TABLE "Banner" ALTER COLUMN "cityId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Banner_cityId_idx" ON "Banner"("cityId");

-- AddForeignKey
ALTER TABLE "Banner" ADD CONSTRAINT "Banner_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "City"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
