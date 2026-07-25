-- AlterTable: add optional device metadata columns for the admin device list
ALTER TABLE "DeviceToken" ADD COLUMN "deviceName" TEXT;
ALTER TABLE "DeviceToken" ADD COLUMN "deviceModel" TEXT;
ALTER TABLE "DeviceToken" ADD COLUMN "osName" TEXT;
ALTER TABLE "DeviceToken" ADD COLUMN "osVersion" TEXT;
ALTER TABLE "DeviceToken" ADD COLUMN "appVersion" TEXT;
