-- An invoice is paid or it is not.
--
-- `Invoice.status` was a five-stage enum (DRAFT, SENT, PAID, OVERDUE,
-- CANCELLED) for an owner who only ever asks "has this been paid?". Whether it
-- was e-mailed is a fact about the invoice (`sentAt`, already there), not a
-- stage it is in, and OVERDUE was never stored — it is computed from `dueAt`.
--
-- After this migration `paidAt` is the single source of truth for "paid", and
-- the one thing the enum alone recorded — CANCELLED — moves to `cancelledAt`.
-- DRAFT and SENT rows need no move: with no `paidAt` they are simply not paid.

-- Add the new column first, so the backfill below can fill it.
ALTER TABLE "Invoice" ADD COLUMN "cancelledAt" TIMESTAMP(3);

-- Backfill 1: PAID with no payment date gets one. "Last touched" is the best
-- evidence of when it was marked paid. (Production has none of these; a local
-- database or a restore may.)
UPDATE "Invoice"
SET "paidAt" = COALESCE("updatedAt", "sentAt", "issuedAt")
WHERE "status" = 'PAID' AND "paidAt" IS NULL;

-- Backfill 2: CANCELLED rows keep being cancelled.
UPDATE "Invoice"
SET "cancelledAt" = COALESCE("updatedAt", "issuedAt")
WHERE "status" = 'CANCELLED';

-- DropIndex
DROP INDEX "Invoice_status_idx";

-- AlterTable
ALTER TABLE "Invoice" DROP COLUMN "status";

-- DropEnum
DROP TYPE "InvoiceStatus";

-- CreateIndex
CREATE INDEX "Invoice_paidAt_idx" ON "Invoice"("paidAt");
