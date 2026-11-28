// ─────────────────────────────────────────────────────────────────────
// Writing a scanned card into the CRM, and the one check that runs before it.
//
// The hub did this in one function (`saveContact` in card.js): a row in
// contacts, a task in the event's group, and the details on the task so the
// follow-up carries them. The same three things happen here, in one
// transaction, so a scan at a stand either lands whole or not at all.
// ─────────────────────────────────────────────────────────────────────

import { prisma } from '@/lib/prisma';
import { luxWallClockToInstant, luxDatePart } from '@/lib/date';
import type { CardRole } from '@/lib/card-scan';

/**
 * The consent sentence a paper card carries. A card handed over at a stand is
 * not permission to e-mail anybody — it is a piece of card. The hub recorded
 * exactly this, in Russian; the sentence is the authority on whether this
 * person may be written to (see `readConsent` in src/lib/office.ts, which reads
 * it as "No e-mail consent"), so it is stored in `Contact.notice` in full and
 * shown on the form before it is saved, never applied silently.
 */
export const PAPER_CARD_NOTICE = 'Paper business card, no consent to e-mail.';

/** How many days after the show the follow-up is due. The hub's default. */
export const FOLLOW_UP_DAYS = 3;

export type Duplicate = {
  kind: 'contact' | 'lead';
  id: string;
  name: string;
  company: string | null;
};

/**
 * Does this e-mail already belong to somebody? Contacts first, then leads —
 * fifty contacts from one afternoon at an expo include people the outreach list
 * already knows, and a second row for the same address means two people writing
 * to them without seeing each other's letters.
 */
export async function findByEmail(email: string): Promise<Duplicate | null> {
  const clean = email.trim().toLowerCase();
  if (!clean) return null;

  const contact = await prisma.contact.findFirst({
    where: { email: { equals: clean, mode: 'insensitive' } },
    orderBy: { createdAt: 'asc' },
    select: { id: true, name: true, company: true },
  });
  if (contact) return { kind: 'contact', ...contact };

  const lead = await prisma.lead.findFirst({
    where: { email: { equals: clean, mode: 'insensitive' } },
    orderBy: { createdAt: 'asc' },
    select: { id: true, name: true, venue: true },
  });
  if (lead) return { kind: 'lead', id: lead.id, name: lead.name, company: lead.venue };

  return null;
}

export const duplicateHref = (d: Duplicate) =>
  d.kind === 'contact' ? `/contacts/${d.id}` : `/leads/${d.id}`;

/** Start of the Luxembourg day `days` from now — what an all-day task is due on. */
export function followUpDue(days = FOLLOW_UP_DAYS): Date {
  const day = new Date(Date.now() + days * 24 * 3600 * 1000);
  return luxWallClockToInstant(luxDatePart(day)) ?? day;
}

export type ScannedCard = {
  name: string;
  company: string;
  title: string;
  email: string;
  phone: string;
  website: string;
  role: CardRole | '';
  note: string;
  lang: string;
  notice: string;
  eventTag: string;
  owner: string | null;
  userId: string | null;
  followUp: boolean;
  photo: string | null;
  photoFilename: string | null;
  photoMime: string | null;
  photoSize: number | null;
};

/**
 * The note on the contact. A job title and a website are facts off the card
 * that `Contact` has no column for, and losing them would mean the photo is the
 * only record — so they join the note, the way the hub joined them.
 */
function composeNote(card: ScannedCard): string | null {
  const parts = [
    card.note,
    card.title ? `Title: ${card.title}` : '',
    card.website,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ').slice(0, 500) : null;
}

/** The follow-up task's body: everything needed to make the call without opening the contact. */
function composeTaskNotes(card: ScannedCard, noteLine: string | null): string | null {
  const lines = [
    card.email ? `E-mail: ${card.email}` : '',
    card.phone ? `Phone: ${card.phone}` : '',
    card.company ? `Company: ${card.company}` : '',
    noteLine ?? '',
    card.notice,
  ].filter(Boolean);
  return lines.length ? lines.join('\n') : null;
}

export type SavedCard = { contactId: string; taskId: string | null; taskTitle: string | null };

export async function saveScannedCard(card: ScannedCard): Promise<SavedCard> {
  const noteLine = composeNote(card);
  const eventLabel = card.eventTag.trim() || 'Expo';

  return prisma.$transaction(async (tx) => {
    const contact = await tx.contact.create({
      data: {
        name: card.name,
        company: card.company || null,
        email: card.email ? card.email.toLowerCase() : null,
        phone: card.phone || null,
        role: card.role || null,
        note: noteLine,
        lang: card.lang || 'en',
        owner: card.owner,
        eventTag: card.eventTag.trim() || null,
        // Read off a photographed paper card — not a form the person filled in
        // themselves, and not typed in from memory afterwards.
        source: 'scan',
        notice: card.notice,
        photo: card.photo,
      },
      select: { id: true },
    });

    if (!card.followUp) return { contactId: contact.id, taskId: null, taskTitle: null };

    // One group per event, created on first use: at a stand there is no time to
    // go and make a list before the second card.
    const group =
      (await tx.taskGroup.findUnique({ where: { name: eventLabel }, select: { id: true } })) ??
      (await tx.taskGroup.create({
        data: { name: eventLabel, createdById: card.userId },
        select: { id: true },
      }));

    const title = `${eventLabel}: ${card.name}${card.company ? ` — ${card.company}` : ''}`;
    const task = await tx.task.create({
      data: {
        title,
        notes: composeTaskNotes(card, noteLine),
        dueAt: followUpDue(),
        allDay: true,
        groupId: group.id,
        // A grower can buy a module, so they go to the top of the list. Exactly
        // the hub's rule.
        priority: card.role === 'grower' ? 1 : 0,
        assigneeId: card.userId,
        createdById: card.userId,
        // "card" is the hub's own value for a task born from a business card,
        // and `src/lib/office.ts` already prints it as "From a contact card".
        // Any non-null source keeps it in the office list and out of the
        // outreach agenda (src/lib/task-scope.ts).
        source: 'card',
        contacts: { create: { contactId: contact.id } },
      },
      select: { id: true, title: true },
    });

    // The photo hangs off the task as well as the contact, so the follow-up can
    // re-read whatever was mis-read. Original name, type and size are kept here
    // — `Contact.photo` holds only the name on disk.
    if (card.photo) {
      await tx.taskAttachment.create({
        data: {
          taskId: task.id,
          filename: card.photoFilename || `Business card — ${card.name}.jpg`,
          mime: card.photoMime,
          size: card.photoSize,
          stored: card.photo,
          uploadedById: card.userId,
        },
      });
    }

    return { contactId: contact.id, taskId: task.id, taskTitle: task.title };
  });
}
