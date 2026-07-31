-- CreateTable
CREATE TABLE "StoreView" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "viewerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoreView_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobView" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "viewerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobView_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreOfferView" (
    "id" TEXT NOT NULL,
    "storeOfferId" TEXT NOT NULL,
    "viewerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoreOfferView_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StoreView_storeId_createdAt_idx" ON "StoreView"("storeId", "createdAt");

-- CreateIndex
CREATE INDEX "StoreView_viewerId_idx" ON "StoreView"("viewerId");

-- CreateIndex
CREATE INDEX "StoreView_createdAt_idx" ON "StoreView"("createdAt");

-- CreateIndex
CREATE INDEX "JobView_jobId_createdAt_idx" ON "JobView"("jobId", "createdAt");

-- CreateIndex
CREATE INDEX "JobView_viewerId_idx" ON "JobView"("viewerId");

-- CreateIndex
CREATE INDEX "JobView_createdAt_idx" ON "JobView"("createdAt");

-- CreateIndex
CREATE INDEX "StoreOfferView_storeOfferId_createdAt_idx" ON "StoreOfferView"("storeOfferId", "createdAt");

-- CreateIndex
CREATE INDEX "StoreOfferView_viewerId_idx" ON "StoreOfferView"("viewerId");

-- CreateIndex
CREATE INDEX "StoreOfferView_createdAt_idx" ON "StoreOfferView"("createdAt");

-- CreateIndex
CREATE INDEX "AdvertisementView_createdAt_idx" ON "AdvertisementView"("createdAt");

-- AddForeignKey
ALTER TABLE "StoreView" ADD CONSTRAINT "StoreView_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoreView" ADD CONSTRAINT "StoreView_viewerId_fkey" FOREIGN KEY ("viewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobView" ADD CONSTRAINT "JobView_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobView" ADD CONSTRAINT "JobView_viewerId_fkey" FOREIGN KEY ("viewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoreOfferView" ADD CONSTRAINT "StoreOfferView_storeOfferId_fkey" FOREIGN KEY ("storeOfferId") REFERENCES "StoreOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoreOfferView" ADD CONSTRAINT "StoreOfferView_viewerId_fkey" FOREIGN KEY ("viewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
