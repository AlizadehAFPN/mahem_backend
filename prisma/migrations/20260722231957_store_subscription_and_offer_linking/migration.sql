-- AlterTable
ALTER TABLE "Store" ADD COLUMN     "logo" TEXT,
ADD COLUMN     "banner" TEXT,
ADD COLUMN     "subscriptionExpiresAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Advertisement" ADD COLUMN     "storeId" TEXT;

-- CreateIndex
CREATE INDEX "Advertisement_storeId_idx" ON "Advertisement"("storeId");

-- AddForeignKey
ALTER TABLE "Advertisement" ADD CONSTRAINT "Advertisement_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE SET NULL ON UPDATE CASCADE;
