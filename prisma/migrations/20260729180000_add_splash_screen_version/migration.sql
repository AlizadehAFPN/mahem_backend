-- CreateTable
CREATE TABLE "SplashScreenVersion" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "SplashScreenVersion_pkey" PRIMARY KEY ("id")
);

-- Seed the single-row counter so the service can always plain
-- `update`/`increment` it without needing an upsert, same as CityVersion.
INSERT INTO "SplashScreenVersion" ("id", "version") VALUES (1, 1);
