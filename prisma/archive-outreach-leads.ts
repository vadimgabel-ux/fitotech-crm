// ─────────────────────────────────────────────────────────────────────
// Archive the cold campaign's leads.
//
//   npx tsx prisma/archive-outreach-leads.ts --dry-run   # show, change nothing
//   npx tsx prisma/archive-outreach-leads.ts             # do it
//
// October 2026: 348 names were bought for a cold e-mail campaign, in batches
// whose `source` reads "Cold campaign oct-2026", "Cold campaign oct-2026 w2…w5"
// and "Outreach batch-01…05". The campaign did not work, and those 348 made the
// fourteen real enquiries — somebody who filled in the form on the site, or
// handed over a card — impossible to find. This sets the 348 aside.
//
// It archives. It does not delete: `archivedAt` is stamped and that is all, so
// every name, note and the record of what was sent to them stays in the
// database and one tap in the UI puts any of them back.
//
// Three properties worth having in a script somebody runs against production:
//
//   • it prints what it is about to do, per source, before doing it, and the
//     same table again afterwards, so the two can be read against each other;
//   • running it twice changes nothing the second time — the update is
//     restricted to rows whose `archivedAt` is still NULL, and the second run
//     reports "0 to archive";
//   • it cannot touch a lead whose source does not match. Non-matching sources
//     are listed too, by name and count, so what is being *left* is as visible
//     as what is being changed.
// ─────────────────────────────────────────────────────────────────────

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * The matching rule, in one place.
 *
 * `source` is trimmed and lower-cased, then has to begin with one of the two
 * campaign prefixes. Prefixes rather than an exact list because the waves were
 * named by hand ("… w2", "… w5", "batch-03") and a list of nine literals would
 * miss the tenth; trimmed and case-insensitive because these strings were typed
 * into five different seed scripts over three weeks. Nothing else matches:
 * "Website order modal", "Contact card" and the rest are left exactly as they
 * are, archived or not.
 */
const PREFIXES = ['cold campaign', 'outreach batch'] as const;

export function isOutreachSource(source: string | null): boolean {
  if (!source) return false;
  const s = source.trim().toLowerCase();
  return PREFIXES.some((p) => s.startsWith(p));
}

type Row = { source: string | null; archived: number; live: number };

function tally(leads: { source: string | null; archivedAt: Date | null }[]): Row[] {
  const by = new Map<string, Row>();
  for (const l of leads) {
    const key = l.source ?? '(no source)';
    const row = by.get(key) ?? { source: l.source, archived: 0, live: 0 };
    if (l.archivedAt) row.archived++;
    else row.live++;
    by.set(key, row);
  }
  return [...by.entries()]
    .sort((a, b) => b[1].live + b[1].archived - (a[1].live + a[1].archived) || a[0].localeCompare(b[0]))
    .map(([, row]) => row);
}

function table(title: string, rows: Row[]) {
  console.log(`\n${title}`);
  if (rows.length === 0) {
    console.log('  (none)');
    return;
  }
  const w = Math.max(6, ...rows.map((r) => (r.source ?? '(no source)').length));
  console.log(`  ${'source'.padEnd(w)}  ${'in list'.padStart(7)}  ${'archived'.padStart(8)}`);
  console.log(`  ${'-'.repeat(w)}  ${'-'.repeat(7)}  ${'-'.repeat(8)}`);
  for (const r of rows) {
    console.log(
      `  ${(r.source ?? '(no source)').padEnd(w)}  ${String(r.live).padStart(7)}  ${String(r.archived).padStart(8)}`,
    );
  }
  const live = rows.reduce((n, r) => n + r.live, 0);
  const archived = rows.reduce((n, r) => n + r.archived, 0);
  console.log(`  ${'TOTAL'.padEnd(w)}  ${String(live).padStart(7)}  ${String(archived).padStart(8)}`);
}

async function main() {
  const dryRun = process.argv.slice(2).some((a) => a === '--dry-run' || a === '-n');

  const all = await prisma.lead.findMany({
    select: { id: true, source: true, archivedAt: true },
    orderBy: { createdAt: 'asc' },
  });

  const matching = all.filter((l) => isOutreachSource(l.source));
  const other = all.filter((l) => !isOutreachSource(l.source));
  const toArchive = matching.filter((l) => l.archivedAt === null);

  console.log('─'.repeat(72));
  console.log(dryRun ? 'DRY RUN — nothing will be written' : 'LIVE RUN — leads will be archived');
  console.log(`Rule: source, trimmed and lower-cased, starts with ${PREFIXES.map((p) => `"${p}"`).join(' or ')}`);
  console.log(`Database: ${all.length} leads in total`);
  console.log('─'.repeat(72));

  table('BEFORE — campaign leads (these match the rule):', tally(matching));
  table('BEFORE — everybody else (never touched by this script):', tally(other));

  console.log(
    `\n${toArchive.length} lead${toArchive.length === 1 ? '' : 's'} to archive` +
      ` (${matching.length - toArchive.length} of the ${matching.length} matching ${
        matching.length - toArchive.length === 1 ? 'is' : 'are'
      } archived already).`,
  );

  if (dryRun) {
    console.log('\nDry run — stopping here. Re-run without --dry-run to apply.');
    return;
  }

  if (toArchive.length === 0) {
    console.log('\nNothing to do. (Already run? This is what a second run looks like.)');
    return;
  }

  const at = new Date();
  // `archivedAt: null` in the filter as well as the id list: two runs started a
  // second apart cannot stamp the same lead twice, and a lead archived by hand
  // in the meantime keeps the date somebody archived it on.
  const { count } = await prisma.lead.updateMany({
    where: { id: { in: toArchive.map((l) => l.id) }, archivedAt: null },
    data: { archivedAt: at },
  });
  console.log(`\nArchived ${count} lead${count === 1 ? '' : 's'} at ${at.toISOString()}.`);

  const after = await prisma.lead.findMany({ select: { source: true, archivedAt: true } });
  table('AFTER — campaign leads:', tally(after.filter((l) => isOutreachSource(l.source))));
  table('AFTER — everybody else:', tally(after.filter((l) => !isOutreachSource(l.source))));

  const stillLive = after.filter((l) => isOutreachSource(l.source) && !l.archivedAt).length;
  const leftAlone = after.filter((l) => !isOutreachSource(l.source) && !l.archivedAt).length;
  console.log(
    `\nDone. ${stillLive} campaign lead${stillLive === 1 ? '' : 's'} still in the list, ` +
      `${leftAlone} other lead${leftAlone === 1 ? '' : 's'} untouched and still in the list.`,
  );
  console.log('Nothing was deleted. /leads?status=ARCHIVED shows what was set aside.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
