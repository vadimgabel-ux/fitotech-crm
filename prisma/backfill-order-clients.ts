// Backfill: attach existing paid orders to a Client.
//
// Order.clientId arrived in step 1 of the plan and was never populated, so
// every order placed before step 2 belongs to nobody. This walks the paid ones
// oldest-first and runs each through the SAME function the live push and the
// manual override use — src/lib/order-client.ts — so there is no second copy of
// the matching rules to drift out of step with the first.
//
// Usage (from the repo root):
//
//   npx tsx prisma/backfill-order-clients.ts --dry-run
//   npx tsx prisma/backfill-order-clients.ts
//
// Safe to run twice: linkOrderToClient leaves an order that already carries a
// clientId exactly as it is, so a second run reports every order as already
// linked and writes nothing.
//
// Oldest first on purpose: the first order of a repeat buyer is the one that
// creates the client, and it is also the one whose address is most likely the
// one that got invoiced.

import { PrismaClient } from '@prisma/client';
import { linkOrderToClient, PAID_ORDER_STATUSES } from '../src/lib/order-client';

const prisma = new PrismaClient();

function parseArgs(argv: string[]) {
  const dryRun = argv.includes('--dry-run') || argv.includes('-n');
  const unknown = argv.filter((a) => a.startsWith('-') && a !== '--dry-run' && a !== '-n');
  return { dryRun, unknown };
}

async function main() {
  const { dryRun, unknown } = parseArgs(process.argv.slice(2));
  if (unknown.length) {
    console.error(`Unknown option ${unknown.join(', ')}. The only option is --dry-run.`);
    process.exitCode = 1;
    return;
  }

  const orders = await prisma.order.findMany({
    where: { status: { in: [...PAID_ORDER_STATUSES] }, clientId: null },
    orderBy: { placedAt: 'asc' },
    select: { ref: true },
  });

  const totalPaid = await prisma.order.count({
    where: { status: { in: [...PAID_ORDER_STATUSES] } },
  });

  console.log(
    `${dryRun ? 'DRY RUN — nothing is written.' : 'Backfilling for real.'}\n` +
      `${totalPaid} paid order(s) in the database, ${orders.length} of them not yet attached to a client.\n`,
  );

  const summary = {
    considered: orders.length,
    linked: 0,
    clientsCreated: 0,
    clientsMatched: 0,
    clientFieldsFilled: 0,
    leadsConverted: 0,
    skipped: 0,
    alreadyLinked: 0,
    failed: 0,
  };

  for (const { ref } of orders) {
    try {
      // One order per transaction: a bad row cannot undo the work already done,
      // and the live route uses the same call inside its own transaction.
      const result = await prisma.$transaction((tx) => linkOrderToClient(tx, { ref }, { dryRun }));
      if (!result) {
        console.log(`  ${ref}  — vanished while the backfill was running; skipped.`);
        summary.skipped++;
        continue;
      }
      if (result.alreadyLinked) {
        summary.alreadyLinked++;
        console.log(`  ${ref}  already linked to ${result.clientName ?? result.clientId} — untouched.`);
        continue;
      }
      if (!result.linked) {
        summary.skipped++;
        console.log(`  ${ref}  not linked (${result.reason}).`);
        continue;
      }
      summary.linked++;
      if (result.clientCreated) summary.clientsCreated++;
      else summary.clientsMatched++;
      summary.clientFieldsFilled += result.filledClientFields.length;
      if (result.leadConverted) summary.leadsConverted++;

      const bits = [
        result.clientCreated
          ? `${dryRun ? 'would create' : 'created'} client "${result.clientName}"`
          : `matched client "${result.clientName}"`,
        result.filledClientFields.length
          ? `${dryRun ? 'would fill' : 'filled'} empty ${result.filledClientFields.join(', ')}`
          : null,
        result.leadConverted ? (dryRun ? 'lead would be converted to WON' : 'lead converted to WON') : null,
      ].filter(Boolean);
      console.log(`  ${ref}  ${bits.join(' · ')}`);
    } catch (e) {
      summary.failed++;
      console.error(`  ${ref}  FAILED: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  console.log(
    [
      '',
      dryRun ? 'Summary of what a real run would do:' : 'Summary of what was done:',
      `  orders considered      ${summary.considered}`,
      `  orders linked          ${summary.linked}`,
      `  clients created        ${summary.clientsCreated}`,
      `  existing clients used  ${summary.clientsMatched}`,
      `  empty client fields    ${summary.clientFieldsFilled}`,
      `  leads converted to WON ${summary.leadsConverted}`,
      `  already linked         ${summary.alreadyLinked}`,
      `  skipped                ${summary.skipped}`,
      `  failed                 ${summary.failed}`,
      '',
      summary.considered === 0
        ? 'Nothing to do — every paid order already belongs to someone.'
        : dryRun
          ? 'Run it again without --dry-run to apply this.'
          : 'Run it again to confirm it reports nothing left to do.',
    ].join('\n'),
  );

  if (summary.failed > 0) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
