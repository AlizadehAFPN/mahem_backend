-- CreateTable
CREATE TABLE "AppSetting" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "aboutText" TEXT NOT NULL DEFAULT '',
    "contactText" TEXT NOT NULL DEFAULT '',
    "telegram" TEXT NOT NULL DEFAULT '',
    "instagram" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppSettingVersion" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "AppSettingVersion_pkey" PRIMARY KEY ("id")
);

-- Seed the single-row version counter so the service can always plain
-- `update`/`increment` it without needing an upsert. The AppSetting content
-- row itself is created lazily on the admin's first save (upsert).
INSERT INTO "AppSettingVersion" ("id", "version") VALUES (1, 1);
