-- Chat messages can now carry a single image (the attach button in the app's
-- chat screen). A message is text, an image, or both, so "text" stops being
-- required — every pre-existing row already has one, so nothing is backfilled.
ALTER TABLE "Message" ADD COLUMN "imageUrl" TEXT;
ALTER TABLE "Message" ALTER COLUMN "text" DROP NOT NULL;
