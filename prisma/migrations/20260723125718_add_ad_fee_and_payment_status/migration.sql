-- AlterTable
ALTER TABLE "Advertisement" ADD COLUMN     "paymentConfirmedAt" TIMESTAMP(3),
ADD COLUMN     "paymentConfirmedById" TEXT,
ADD COLUMN     "paymentStatus" "PaymentStatus";

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "adFeeToman" INTEGER;

-- CreateIndex
CREATE INDEX "Advertisement_paymentStatus_idx" ON "Advertisement"("paymentStatus");

-- AddForeignKey
ALTER TABLE "Advertisement" ADD CONSTRAINT "Advertisement_paymentConfirmedById_fkey" FOREIGN KEY ("paymentConfirmedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
