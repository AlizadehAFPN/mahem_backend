-- Drops the StoreOffer branch entirely. It was a second, parallel model for
-- "a discount belonging to a storefront" that nothing ever used: the mobile
-- app and the admin panel both express that through Advertisement.storeId
-- instead. It also had no lat/lng and no categoryId, so by construction its
-- rows could never appear on the تخفیف‌یاب map or in the category-filtered
-- discount feed — which is precisely what a storefront discount is supposed
-- to do.

-- Any notification that referenced a StoreOffer points at a row that is about
-- to disappear, so it would deep-link nowhere. Deleted before the enum is
-- rebuilt, since the cast below cannot represent these two values.
DELETE FROM "Notification"
WHERE "type" IN ('STORE_OFFER_APPROVED', 'STORE_OFFER_REJECTED');

-- Postgres has no "drop enum value", so the type is rebuilt without the two
-- STORE_OFFER_* members and swapped in (the same shape prisma migrate emits).
CREATE TYPE "NotificationType_new" AS ENUM (
    'ADVERTISEMENT_APPROVED',
    'ADVERTISEMENT_REJECTED',
    'STORE_APPROVED',
    'STORE_REJECTED',
    'JOB_APPROVED',
    'JOB_REJECTED',
    'PAYMENT_CONFIRMED',
    'REPORT_REVIEWED',
    'NEW_CHAT_MESSAGE',
    'ADMIN_MESSAGE'
);
ALTER TABLE "Notification"
    ALTER COLUMN "type" TYPE "NotificationType_new"
    USING ("type"::text::"NotificationType_new");
ALTER TYPE "NotificationType" RENAME TO "NotificationType_old";
ALTER TYPE "NotificationType_new" RENAME TO "NotificationType";
DROP TYPE "NotificationType_old";

-- DropTable (StoreOfferView first — it FKs into StoreOffer)
DROP TABLE IF EXISTS "StoreOfferView";
DROP TABLE IF EXISTS "StoreOffer";
