-- An order placed from an M30's QR page carries the module it came from.
-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "deviceId" INTEGER,
ADD COLUMN     "deviceName" TEXT,
ADD COLUMN     "deviceClient" TEXT;

-- CreateIndex
CREATE INDEX "Order_deviceId_idx" ON "Order"("deviceId");
