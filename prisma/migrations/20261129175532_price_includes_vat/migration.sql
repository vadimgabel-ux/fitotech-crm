-- AlterTable
ALTER TABLE "InvoiceItem" ADD COLUMN     "priceIncludesVat" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "priceIncludesVat" BOOLEAN NOT NULL DEFAULT false;
