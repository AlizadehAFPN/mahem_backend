-- CreateTable
CREATE TABLE "CityVersion" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "CityVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttributeOptionVersion" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "AttributeOptionVersion_pkey" PRIMARY KEY ("id")
);

-- Seed both single-row counters so their services can always plain
-- `update`/`increment` them without needing an upsert.
INSERT INTO "CityVersion" ("id", "version") VALUES (1, 1);
INSERT INTO "AttributeOptionVersion" ("id", "version") VALUES (1, 1);
