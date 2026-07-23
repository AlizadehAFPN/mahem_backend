-- CreateTable
CREATE TABLE "AdvertisementView" (
    "id" TEXT NOT NULL,
    "advertisementId" TEXT NOT NULL,
    "viewerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdvertisementView_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdvertisementView_advertisementId_createdAt_idx" ON "AdvertisementView"("advertisementId", "createdAt");

-- CreateIndex
CREATE INDEX "AdvertisementView_viewerId_idx" ON "AdvertisementView"("viewerId");

-- AddForeignKey
ALTER TABLE "AdvertisementView" ADD CONSTRAINT "AdvertisementView_advertisementId_fkey" FOREIGN KEY ("advertisementId") REFERENCES "Advertisement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdvertisementView" ADD CONSTRAINT "AdvertisementView_viewerId_fkey" FOREIGN KEY ("viewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
