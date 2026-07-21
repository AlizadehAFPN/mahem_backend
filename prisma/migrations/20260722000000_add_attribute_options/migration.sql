-- CreateTable
CREATE TABLE "AttributeOption" (
    "id" TEXT NOT NULL,
    "groupKey" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AttributeOption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AttributeOption_groupKey_idx" ON "AttributeOption"("groupKey");

-- CreateIndex
CREATE UNIQUE INDEX "AttributeOption_groupKey_label_key" ON "AttributeOption"("groupKey", "label");
