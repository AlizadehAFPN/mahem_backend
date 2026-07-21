-- CreateTable
CREATE TABLE "SplashScreen" (
    "id" TEXT NOT NULL,
    "cityId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SplashScreen_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SplashScreen_cityId_key" ON "SplashScreen"("cityId");

-- AddForeignKey
ALTER TABLE "SplashScreen" ADD CONSTRAINT "SplashScreen_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "City"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
