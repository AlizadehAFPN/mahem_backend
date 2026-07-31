-- Data-only migration (no schema change): تخفیف‌یاب ads are free to post.
-- The Figma "ثبت آگهی- تخفیف یاب" frame headers the form with
-- «ثبت رایگان آگهی», and prisma/seed.ts no longer sets adFeeToman on this
-- root — this brings already-seeded databases in line so the app stops
-- routing discount submissions through CreateAdsPaymentScreen.
UPDATE "Category" SET "adFeeToman" = NULL WHERE "slug" = 'تخفیف-یاب';

-- Clients cache the category tree locally and only refetch once this counter
-- moves (see CategoriesService.bumpVersion), so without the bump installed
-- apps would keep charging from their cached copy of the old fee.
UPDATE "CategoryVersion" SET "version" = "version" + 1 WHERE "id" = 1;
