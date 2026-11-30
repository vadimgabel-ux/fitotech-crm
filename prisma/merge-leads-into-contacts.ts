// ─────────────────────────────────────────────────────────────────────────────
// The live leads move into Contact.
//
//   "Leads and contacts are the same thing: new relationships we are working
//    that have not become clients yet. Leads mostly arrive from the website,
//    contacts from business cards. Merge them carefully into one."
//
// Usage (from the repo root):
//
//   npx tsx prisma/merge-leads-into-contacts.ts --dry-run
//   npx tsx prisma/merge-leads-into-contacts.ts
//
// What it does, per live lead, in one transaction each:
//
//   1. A `Contact` with kind = "lead", mapped by src/lib/lead-merge.ts — the
//      same module the website's POST /api/external/leads now uses, so there
//      is one definition of "a lead is a person" and not two.
//   2. If a contact with the same e-mail is already here, that contact is
//      filled in from the lead instead of a second row being created. Only
//      blank fields are written; the note is appended to. Never an overwrite.
//   3. Every task pointing at the lead through `Task.leadId` gets a
//      `TaskContact` row for the person, and `leadId` is cleared. The task
//      keeps its due date, its group and its history; it now hangs off the
//      person it was always about. (Clearing `leadId` also takes the task out
//      of reach of the `onDelete: Cascade` on that column.)
//   4. `Contact.leadId` points back at the lead row it came from, and
//      `Contact.sourceKey` is "lead:<lead id>" — which is what makes a second
//      run a no-op.
//
// What it never does:
//
//   • touch an archived lead — the 348 bought names of the cold campaign are a
//     closed record and are not people we are working;
//   • delete or modify any `Lead` row, `LeadTouch` or `InboundMessage`. The
//     campaign's record stays exactly as it is, and every merged person keeps a
//     link to the lead row they came from;
//   • overwrite anything on a contact who was already here.
//
// Safe to run twice: the second run finds `Contact.leadId` already set for
// every live lead and writes nothing.
// ─────────────────────────────────────────────────────────────────────────────

import { PrismaClient } from '@prisma/client';
import {
  SEGMENT_ROLE,
  contactFromLead,
  fillBlanksFromLead,
  segmentLabel,
  type LeadLike,
} from '../src/lib/lead-merge';

const prisma = new PrismaClient();

/** A lead was contacted if the pipeline ever moved past "nobody has answered". */
const CONTACTED_STATUSES = ['CONTACTED', 'DEMO', 'WON', 'LOST'];

function parseArgs(argv: string[]) {
  const dryRun = argv.includes('--dry-run') || argv.includes('-n');
  const unknown = argv.filter((a) => a.startsWith('-') && a !== '--dry-run' && a !== '-n');
  return { dryRun, unknown };
}

type Plan = {
  leadId: string;
  label: string;
  action: 'create' | 'merge' | 'already';
  contactId: string | null;
  contactName: string | null;
  filled: string[];
  taskIds: string[];
  tasksAlreadyLinked: number;
  clientId: string | null;
  contactedAt: Date | null;
  role: string | null;
  segment: string;
};

async function main() {
  const { dryRun, unknown } = parseArgs(process.argv.slice(2));
  if (unknown.length) {
    console.error(`Unknown option ${unknown.join(', ')}. The only option is --dry-run.`);
    process.exitCode = 1;
    return;
  }

  const mode = dryRun ? 'DRY RUN — nothing will be written' : 'LIVE — rows will be written';
  console.log(`\nMerging live leads into contacts. ${mode}.\n`);

  const [liveCount, archivedCount, contactCount] = await Promise.all([
    prisma.lead.count({ where: { archivedAt: null } }),
    prisma.lead.count({ where: { archivedAt: { not: null } } }),
    prisma.contact.count(),
  ]);
  console.log(
    `Before: ${liveCount} live ${liveCount === 1 ? 'lead' : 'leads'}, ` +
      `${archivedCount} archived (never touched), ${contactCount} contacts.\n`,
  );

  const leads = await prisma.lead.findMany({
    where: { archivedAt: null },
    orderBy: { createdAt: 'asc' },
  });

  const plans: Plan[] = [];

  for (const lead of leads) {
    const label = lead.venue ? `${lead.name} — ${lead.venue}` : lead.name;
    const leadLike: LeadLike = lead as unknown as LeadLike;

    // Already merged? `Contact.leadId` is set by both paths below, so it is the
    // one question that makes this script idempotent.
    const merged = await prisma.contact.findFirst({
      where: { leadId: lead.id },
      orderBy: { createdAt: 'asc' },
      select: { id: true, name: true },
    });
    if (merged) {
      plans.push({
        leadId: lead.id,
        label,
        action: 'already',
        contactId: merged.id,
        contactName: merged.name,
        filled: [],
        taskIds: [],
        tasksAlreadyLinked: 0,
        clientId: lead.convertedToClientId,
        contactedAt: null,
        role: null,
        segment: lead.segment,
      });
      continue;
    }

    const email = (lead.email ?? '').trim().toLowerCase();
    const existing = email
      ? await prisma.contact.findFirst({
          where: { email: { equals: email, mode: 'insensitive' } },
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            name: true,
            company: true,
            email: true,
            phone: true,
            role: true,
            city: true,
            country: true,
            source: true,
            note: true,
            contactedAt: true,
            convertedToClientId: true,
            sourceKey: true,
          },
        })
      : null;

    const contactedAt = CONTACTED_STATUSES.includes(lead.status) ? lead.updatedAt : null;

    // The tasks that point at this lead, and which of them already know the
    // person (a re-run, or somebody linked them by hand).
    const tasks = await prisma.task.findMany({
      where: { leadId: lead.id },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });
    let tasksAlreadyLinked = 0;
    if (existing && tasks.length) {
      tasksAlreadyLinked = await prisma.taskContact.count({
        where: { contactId: existing.id, taskId: { in: tasks.map((t) => t.id) } },
      });
    }

    if (existing) {
      const { filled } = fillBlanksFromLead(existing, leadLike, {
        contactedAt,
        convertedToClientId: lead.convertedToClientId,
      });
      plans.push({
        leadId: lead.id,
        label,
        action: 'merge',
        contactId: existing.id,
        contactName: existing.name,
        filled,
        taskIds: tasks.map((t) => t.id),
        tasksAlreadyLinked,
        clientId: lead.convertedToClientId,
        contactedAt,
        role: SEGMENT_ROLE[lead.segment] ?? null,
        segment: lead.segment,
      });
    } else {
      plans.push({
        leadId: lead.id,
        label,
        action: 'create',
        contactId: null,
        contactName: lead.name,
        filled: [],
        taskIds: tasks.map((t) => t.id),
        tasksAlreadyLinked: 0,
        clientId: lead.convertedToClientId,
        contactedAt,
        role: SEGMENT_ROLE[lead.segment] ?? null,
        segment: lead.segment,
      });
    }
  }

  // ── What will happen ──────────────────────────────────────────────────────
  for (const p of plans) {
    if (p.action === 'already') {
      console.log(`· ${p.label}\n    already merged into contact ${p.contactId} (${p.contactName}) — nothing to do`);
      continue;
    }
    const verb = p.action === 'create' ? 'NEW contact' : `MERGE into existing contact ${p.contactId}`;
    const bits = [
      p.role ? `role=${p.role}` : `role=— (segment ${segmentLabel(p.segment)} has no role)`,
      p.contactedAt ? `contacted ${p.contactedAt.toISOString().slice(0, 10)}` : 'not contacted',
      p.clientId ? `client ${p.clientId}` : null,
      p.taskIds.length
        ? `${p.taskIds.length} ${p.taskIds.length === 1 ? 'task' : 'tasks'} re-pointed` +
          (p.tasksAlreadyLinked ? ` (${p.tasksAlreadyLinked} already linked)` : '')
        : 'no tasks',
      p.action === 'merge' ? `fills: ${p.filled.length ? p.filled.join(', ') : 'nothing — every field already set'}` : null,
    ].filter(Boolean);
    console.log(`· ${p.label}\n    ${verb}\n    ${bits.join(' · ')}`);
  }

  const toCreate = plans.filter((p) => p.action === 'create');
  const toMerge = plans.filter((p) => p.action === 'merge');
  const already = plans.filter((p) => p.action === 'already');
  const taskCount = plans.reduce((n, p) => n + p.taskIds.length, 0);

  console.log(
    `\nPlan: ${toCreate.length} new ${toCreate.length === 1 ? 'contact' : 'contacts'}, ` +
      `${toMerge.length} merged into an existing contact, ` +
      `${already.length} already done, ` +
      `${taskCount} ${taskCount === 1 ? 'task' : 'tasks'} re-pointed.`,
  );

  if (dryRun) {
    console.log('\nDry run — nothing was written.\n');
    return;
  }

  // ── Do it ─────────────────────────────────────────────────────────────────
  let created = 0;
  let mergedInto = 0;
  let tasksMoved = 0;
  let taskLinksMade = 0;
  let clientsKept = 0;

  for (const p of plans) {
    if (p.action === 'already') continue;
    const lead = leads.find((l) => l.id === p.leadId)!;
    const leadLike: LeadLike = lead as unknown as LeadLike;

    await prisma.$transaction(async (tx) => {
      let contactId: string;

      if (p.action === 'create') {
        const base = contactFromLead(leadLike);
        const contact = await tx.contact.create({
          data: {
            ...base,
            contactedAt: p.contactedAt,
            convertedToClientId: lead.convertedToClientId,
            leadId: lead.id,
            sourceKey: `lead:${lead.id}`,
            // The day we met them, not the day the merge ran. Without this
            // everybody who came over arrives dated today, the Added column
            // lies and sorting by it puts a June enquiry above last week's.
            createdAt: lead.createdAt,
          },
          select: { id: true },
        });
        contactId = contact.id;
        created += 1;
      } else {
        contactId = p.contactId!;
        const current = await tx.contact.findUniqueOrThrow({
          where: { id: contactId },
          select: {
            company: true,
            email: true,
            phone: true,
            role: true,
            city: true,
            country: true,
            source: true,
            note: true,
            contactedAt: true,
            convertedToClientId: true,
            sourceKey: true,
          },
        });
        const { data } = fillBlanksFromLead(current, leadLike, {
          contactedAt: p.contactedAt,
          convertedToClientId: lead.convertedToClientId,
        });
        await tx.contact.update({
          where: { id: contactId },
          data: {
            ...data,
            leadId: lead.id,
            // Only if they have no import key of their own — a hub contact
            // keeps "hub:contact:<n>", which is how it got here.
            ...(current.sourceKey ? {} : { sourceKey: `lead:${lead.id}` }),
          },
        });
        mergedInto += 1;
      }

      if (lead.convertedToClientId) clientsKept += 1;

      for (const taskId of p.taskIds) {
        const link = await tx.taskContact.findUnique({
          where: { taskId_contactId: { taskId, contactId } },
          select: { taskId: true },
        });
        if (!link) {
          await tx.taskContact.create({ data: { taskId, contactId } });
          taskLinksMade += 1;
        }
        await tx.task.update({ where: { id: taskId }, data: { leadId: null } });
        tasksMoved += 1;
      }
    });
  }

  // ── What happened ─────────────────────────────────────────────────────────
  const [afterContacts, afterLeads, afterArchived, afterTasksOnLeads, kindLead, kindSupplier] =
    await Promise.all([
      prisma.contact.count(),
      prisma.lead.count({ where: { archivedAt: null } }),
      prisma.lead.count({ where: { archivedAt: { not: null } } }),
      prisma.task.count({ where: { leadId: { not: null } } }),
      prisma.contact.count({ where: { kind: 'lead' } }),
      prisma.contact.count({ where: { kind: 'supplier' } }),
    ]);

  console.log(
    `\nDone.\n` +
      `  contacts created ............ ${created}\n` +
      `  merged into existing ........ ${mergedInto}\n` +
      `  already merged (skipped) .... ${already.length}\n` +
      `  tasks re-pointed ............ ${tasksMoved} (${taskLinksMade} new task↔person links)\n` +
      `  client links carried over ... ${clientsKept}\n` +
      `\nAfter: ${afterContacts} contacts (${kindLead} leads, ${kindSupplier} suppliers), ` +
      `${afterLeads} lead rows still unarchived, ${afterArchived} archived (untouched), ` +
      `${afterTasksOnLeads} tasks still pointing at a lead.\n`,
  );

  // A sanity line that is cheap and catches the one thing that would be hard
  // to spot later: two people for one e-mail address.
  const dupes = await prisma.$queryRaw<{ email: string; n: bigint }[]>`
    SELECT lower(email) AS email, count(*) AS n
    FROM "Contact"
    WHERE email IS NOT NULL AND email <> ''
    GROUP BY lower(email)
    HAVING count(*) > 1
  `;
  if (dupes.length) {
    console.log('Two contacts share an e-mail address:');
    for (const d of dupes) console.log(`  ${d.email} — ${Number(d.n)} rows`);
    console.log('');
  } else {
    console.log('No e-mail address belongs to two contacts.\n');
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
