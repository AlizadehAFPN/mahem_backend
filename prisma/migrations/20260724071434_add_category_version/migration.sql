-- CreateTable
CREATE TABLE "CategoryVersion" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "CategoryVersion_pkey" PRIMARY KEY ("id")
);

-- Seed the single counter row so CategoriesService can always plain
-- `update`/`increment` it without needing an upsert.
INSERT INTO "CategoryVersion" ("id", "version") VALUES (1, 1);
