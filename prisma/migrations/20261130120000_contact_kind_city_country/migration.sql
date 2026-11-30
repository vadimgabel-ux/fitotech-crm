-- People get a kind, and a place.
--
-- "Leads and contacts are the same thing: new relationships we are working
-- that have not become clients yet." So `Lead` stops being a table of people
-- and `Contact` becomes the one person row — with `kind` saying what that
-- person is to us:
--
--   lead     (the default) — somebody we are working towards a sale
--   supplier                — somebody we buy from
--
-- `kind` is deliberately not `role`: role stays "what they do" (chef, grower,
-- seeds, parts), kind is "what they are to us". A seed supplier is
-- kind=supplier, role=seeds, and both facts are true at once.
--
-- Every existing contact becomes a lead, which is what they already were: a
-- new relationship from an expo card or the website form. Nothing is a
-- supplier until somebody says so on their page.
--
-- `city` and `country` come with the leads being merged in from `Lead`
-- (prisma/merge-leads-into-contacts.ts). A lead carried both and a contact had
-- nowhere to put them; folding a city into `note` would have made the one
-- fact the owner recognises a venue by unsearchable.

-- AlterTable
ALTER TABLE "Contact" ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'lead',
ADD COLUMN     "city" TEXT,
ADD COLUMN     "country" TEXT;

-- CreateIndex
CREATE INDEX "Contact_kind_idx" ON "Contact"("kind");
