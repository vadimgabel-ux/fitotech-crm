// ─────────────────────────────────────────────────────────────────────────
// A one-off correction for the lead merge of 30 November 2026.
//
// merge-leads-into-contacts.ts created each person without setting
// `createdAt`, so fifteen people who had been with us since June arrived
// dated the day the script ran. The Added column read 30 Nov for all of
// them, and sorting by it was meaningless.
//
// This sets each merged contact's `createdAt` to the earliest moment we knew
// that person: the lead's own date, or the contact's own if it was already
// there first (one person existed on both sides and the contact came first).
// It only ever moves the date earlier, so running it again changes nothing.
//
//   npx tsx prisma/fix-merged-lead-dates.ts --dry-run
//   npx tsx prisma/fix-merged-lead-dates.ts
//
// The merge script now sets the date itself, so this is history rather than
// a tool — it stays in the repository because it explains why `createdAt` on
// those rows is older than the row itself.
// ─────────────────────────────────────────────────────────────────────────
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const dryRun = process.argv.includes('--dry-run');

const day = (d: Date) => d.toISOString().slice(0, 10);

async function main() {
  const merged = await prisma.contact.findMany({
    where: { leadId: { not: null } },
    select: { id: true, name: true, createdAt: true, lead: { select: { createdAt: true } } },
    orderBy: { createdAt: 'asc' },
  });

  console.log(`${merged.length} people came from a lead.`);
  if (dryRun) console.log('Dry run — nothing will be written.\n');

  let moved = 0;
  for (const c of merged) {
    const leadDate = c.lead?.createdAt;
    if (!leadDate || leadDate >= c.createdAt) {
      console.log(`  ${c.name} — already ${day(c.createdAt)}, left alone`);
      continue;
    }
    console.log(`  ${c.name} — ${day(c.createdAt)} → ${day(leadDate)}`);
    if (!dryRun) {
      await prisma.contact.update({ where: { id: c.id }, data: { createdAt: leadDate } });
    }
    moved += 1;
  }

  console.log(
    dryRun
      ? `\n${moved} dates would move. Re-run without --dry-run to apply.`
      : `\n${moved} dates moved back to when we actually met the person.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
