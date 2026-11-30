-- "Have we contacted them?", and "they became a client".
--
-- Both questions were answerable about a lead and not about a contact, which
-- is one of the reasons the two lists existed. `Lead.status` answered the
-- first with a five-stage pipeline nobody kept up to date; a date answers it
-- honestly — set when somebody ticks the box in the list, cleared when they
-- untick it — and "when" is the question that follows "did we".
--
-- `convertedToClientId` is the same column `Lead` has, moved to where the
-- people now live. ON DELETE SET NULL: deleting a client must not delete the
-- person we sold to, it only forgets the account.

-- AlterTable
ALTER TABLE "Contact" ADD COLUMN     "contactedAt" TIMESTAMP(3),
ADD COLUMN     "convertedToClientId" TEXT;

-- CreateIndex
CREATE INDEX "Contact_contactedAt_idx" ON "Contact"("contactedAt");

-- CreateIndex
CREATE INDEX "Contact_convertedToClientId_idx" ON "Contact"("convertedToClientId");

-- AddForeignKey
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_convertedToClientId_fkey" FOREIGN KEY ("convertedToClientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
