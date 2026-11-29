-- Leads get an archive, and the cold campaign's autopilot switch goes.
--
-- `archivedAt` is how a lead leaves the list without being deleted: the
-- October 2026 cold campaign's 348 bought names made the dozen real enquiries
-- unreadable, and they are archived rather than removed (see
-- prisma/archive-outreach-leads.ts). Every existing lead stays visible —
-- the column is nullable and defaults to NULL, so nothing is archived by
-- applying this.
--
-- `autopilot` told the outreach cron which leads it was allowed to e-mail.
-- The cron, its route and the toggle are deleted, so the column has no reader
-- and no writer. What was actually sent is in "LeadTouch", which is untouched.

-- AlterTable
ALTER TABLE "Lead" DROP COLUMN "autopilot",
ADD COLUMN     "archivedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Lead_archivedAt_idx" ON "Lead"("archivedAt");
