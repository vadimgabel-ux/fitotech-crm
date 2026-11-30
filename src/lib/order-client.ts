// ─────────────────────────────────────────────────────────────────────────────
// Matching a webshop order to the person who placed it.
//
// `Client` used to mean "someone we invoice". A webshop buyer existed only as a
// name and an e-mail copied onto each Order, so a repeat buyer looked like two
// unrelated orders and a buyer who had once been a Lead had no connection to
// that lead. This module is the ONE definition of how an order is matched to a
// person. It is called from exactly three places and must stay that way:
//
//   • src/app/api/external/orders/route.ts  — live, when a push moves an order
//     forward into PAID (or SHIPPED);
//   • prisma/backfill-order-clients.ts      — the one-off catch-up for orders
//     that predate this code;
//   • src/app/(app)/orders/actions.ts       — the manual override, when the
//     automatic match got the wrong person.
//
// The rules, all of them deliberate:
//
//   1. **E-mail only.** Matching is on the e-mail, trimmed and compared without
//      regard to case. Never on the name — two "Anne Weber"s are two people,
//      and "anne weber" typed at checkout is not evidence of anything.
//   2. **Paid orders only.** PAID and SHIPPED link (a shipped order was paid).
//      PENDING is not a customer yet, CANCELLED never became one, and REFUNDED
//      is money that went back out — none of them create or touch a client.
//      An order with no e-mail links nothing at all.
//   3. **Never overwrite.** On an existing client only fields that are empty
//      get filled from the order. The address on a Client is the invoicing
//      address the accountant uses; the one on an Order is wherever the courier
//      was sent that week. Silently replacing the first with the second puts a
//      wrong address on a real invoice.
//   4. **Idempotent.** An order that already carries a clientId is left exactly
//      as it is, so a retried Revolut webhook cannot mint a second client and a
//      second backfill run is a no-op.
// ─────────────────────────────────────────────────────────────────────────────

import type { Prisma, PrismaClient, OrderStatus } from '@prisma/client';

// Works with both `prisma` and the `tx` handed to a $transaction callback.
export type Db = PrismaClient | Prisma.TransactionClient;

// The statuses that mean "this person actually bought something".
export const PAID_ORDER_STATUSES = ['PAID', 'SHIPPED'] as const satisfies readonly OrderStatus[];

export function isPaidStatus(status: OrderStatus): boolean {
  return (PAID_ORDER_STATUSES as readonly OrderStatus[]).includes(status);
}

// Why an order is not attached to anybody. Rendered as a sentence on the order
// page — a blank space there just looks like a bug.
export type UnlinkedReason = 'no-email' | 'not-paid' | 'detached';

export type LinkResult = {
  orderId: string;
  ref: string;
  /** true when the order ends up carrying a clientId. */
  linked: boolean;
  clientId: string | null;
  clientName: string | null;
  /** A brand-new Client row was (or would be) created. */
  clientCreated: boolean;
  /** Names of the previously-empty client fields filled from this order. */
  filledClientFields: string[];
  /** The order already carried this client — nothing was touched. */
  alreadyLinked: boolean;
  leadId: string | null;
  leadConverted: boolean;
  /** Set when `linked` is false. */
  reason?: UnlinkedReason;
};

const normaliseEmail = (raw: string | null | undefined): string | null => {
  const s = (raw ?? '').trim().toLowerCase();
  return s.length ? s : null;
};

const blank = (v: string | null | undefined): boolean => !((v ?? '').trim().length);

// The shop sends `countryName` with every paid order, but a PENDING push that
// is later promoted may only carry the ISO code. These are the countries the
// shop ships to; anything else falls back to the code itself, which is still
// better on an invoice than an empty field.
const COUNTRY_BY_CODE: Record<string, string> = {
  LU: 'Luxembourg',
  BE: 'Belgium',
  DE: 'Germany',
  FR: 'France',
  NL: 'Netherlands',
};

/** Country as it should read on a Client row, from the order's country fields. */
export function countryFromOrder(order: {
  countryName: string | null;
  countryCode: string | null;
}): string | null {
  const named = (order.countryName ?? '').trim();
  if (named) return named;
  const code = (order.countryCode ?? '').trim().toUpperCase();
  if (!code) return null;
  return COUNTRY_BY_CODE[code] ?? code;
}

/** The order's shipping street as one line, address line 2 folded in. */
function streetFromOrder(order: { addressLine1: string | null; addressLine2: string | null }) {
  const s = [order.addressLine1, order.addressLine2]
    .map((l) => (l ?? '').trim())
    .filter(Boolean)
    .join(', ');
  return s.length ? s : null;
}

// A dated line in a notes field ("[auto 2026-11-28 14:05] …"), the shape every
// automatic note in a lead's or a client's history is written in.
export function autoNote(existing: string | null, line: string, now: Date = new Date()): string {
  const stamp = now.toISOString().slice(0, 16).replace('T', ' ');
  const entry = `[auto ${stamp}] ${line}`;
  return existing && existing.trim().length ? `${existing}\n${entry}` : entry;
}

type OrderForMatch = {
  id: string;
  ref: string;
  status: OrderStatus;
  clientId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  postcode: string | null;
  countryCode: string | null;
  countryName: string | null;
  totalCents: number;
};

const ORDER_SELECT = {
  id: true,
  ref: true,
  status: true,
  clientId: true,
  customerName: true,
  customerEmail: true,
  customerPhone: true,
  addressLine1: true,
  addressLine2: true,
  city: true,
  postcode: true,
  countryCode: true,
  countryName: true,
  totalCents: true,
} as const;

function skipped(order: OrderForMatch, reason: UnlinkedReason): LinkResult {
  return {
    orderId: order.id,
    ref: order.ref,
    linked: false,
    clientId: null,
    clientName: null,
    clientCreated: false,
    filledClientFields: [],
    alreadyLinked: false,
    leadId: null,
    leadConverted: false,
    reason,
  };
}

/**
 * Find or create the Client behind a paid order, attach the order to them, and
 * convert a matching open Lead.
 *
 * With `dryRun` it performs every read and every decision and then writes
 * nothing — so `--dry-run` in the backfill reports exactly what the real run
 * will do, out of this same function rather than a second implementation.
 */
export async function linkOrderToClient(
  db: Db,
  orderIdOrRef: { id: string } | { ref: string },
  opts: { dryRun?: boolean; now?: Date } = {},
): Promise<LinkResult | null> {
  const dryRun = opts.dryRun ?? false;
  const now = opts.now ?? new Date();

  const where =
    'id' in orderIdOrRef
      ? { id: orderIdOrRef.id }
      : { ref: orderIdOrRef.ref.trim().toUpperCase() };
  const order = (await db.order.findUnique({ where, select: ORDER_SELECT })) as OrderForMatch | null;
  if (!order) return null;

  // Already somebody's. A webhook retry lands here, and so does the second
  // backfill run: both leave the row alone.
  if (order.clientId) {
    const client = await db.client.findUnique({
      where: { id: order.clientId },
      select: { id: true, name: true },
    });
    return {
      orderId: order.id,
      ref: order.ref,
      linked: true,
      clientId: order.clientId,
      clientName: client?.name ?? null,
      clientCreated: false,
      filledClientFields: [],
      alreadyLinked: true,
      leadId: null,
      leadConverted: false,
    };
  }

  if (!isPaidStatus(order.status)) return skipped(order, 'not-paid');

  const email = normaliseEmail(order.customerEmail);
  if (!email) return skipped(order, 'no-email');

  // ── Find the person ───────────────────────────────────────────────────────
  // Archived clients count: someone who was archived and then bought again is
  // still the same person, and creating a second row for them is the duplicate
  // this whole module exists to prevent. Active first, then the oldest row, so
  // the choice is stable across runs if duplicates already exist.
  const existing = await db.client.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    orderBy: [{ active: 'desc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      street: true,
      city: true,
      postalCode: true,
      country: true,
    },
  });

  const orderStreet = streetFromOrder(order);
  const orderCountry = countryFromOrder(order);

  let clientId: string;
  let clientName: string;
  let clientCreated = false;
  const filledClientFields: string[] = [];

  if (existing) {
    clientId = existing.id;
    clientName = existing.name;

    // Fill the gaps only. Never replace a value that is already there — the
    // invoicing address is the accountant's, not the courier's.
    const fill: Prisma.ClientUpdateInput = {};
    if (blank(existing.email)) {
      fill.email = email;
      filledClientFields.push('email');
    }
    if (blank(existing.phone) && !blank(order.customerPhone)) {
      fill.phone = order.customerPhone!.trim();
      filledClientFields.push('phone');
    }
    if (blank(existing.street) && orderStreet) {
      fill.street = orderStreet;
      filledClientFields.push('street');
    }
    if (blank(existing.city) && !blank(order.city)) {
      fill.city = order.city!.trim();
      filledClientFields.push('city');
    }
    if (blank(existing.postalCode) && !blank(order.postcode)) {
      fill.postalCode = order.postcode!.trim();
      filledClientFields.push('postalCode');
    }
    // `country` is NOT NULL with a default, so in practice it is only ever
    // empty on a row imported with a blank string.
    if (blank(existing.country) && orderCountry) {
      fill.country = orderCountry;
      filledClientFields.push('country');
    }
    if (!dryRun && filledClientFields.length) {
      await db.client.update({ where: { id: clientId }, data: fill });
    }
  } else {
    clientCreated = true;
    clientName = order.customerName.trim() || email;
    const data: Prisma.ClientCreateInput = {
      name: clientName,
      email,
      phone: blank(order.customerPhone) ? null : order.customerPhone!.trim(),
      street: orderStreet,
      city: blank(order.city) ? null : order.city!.trim(),
      postalCode: blank(order.postcode) ? null : order.postcode!.trim(),
      country: orderCountry ?? 'Luxembourg',
      notes: autoNote(null, `Created from webshop order ${order.ref}.`, now),
    };
    if (dryRun) {
      clientId = '(new)';
    } else {
      const created = await db.client.create({ data, select: { id: true } });
      clientId = created.id;
    }
  }

  if (!dryRun) {
    // Guarded on clientId still being null: if two pushes of the same ref race
    // each other, the loser updates nothing instead of overwriting the winner.
    await db.order.updateMany({
      where: { id: order.id, clientId: null },
      data: { clientId },
    });
  }

  // ── Lead → client ─────────────────────────────────────────────────────────
  // An open lead with this e-mail is the same person: mark it WON, point it at
  // the client and say why in its notes. A lead already converted (to anyone)
  // is never touched — re-pointing it would rewrite history.
  const lead = await db.lead.findFirst({
    where: {
      email: { equals: email, mode: 'insensitive' },
      convertedToClientId: null,
      status: { notIn: ['WON', 'LOST'] },
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true, notes: true },
  });

  let leadConverted = false;
  if (lead && clientId !== '(new)') {
    leadConverted = true;
    if (!dryRun) {
      await db.lead.update({
        where: { id: lead.id },
        data: {
          status: 'WON',
          convertedToClientId: clientId,
          notes: autoNote(
            lead.notes,
            `Won — paid webshop order ${order.ref}. Linked to client "${clientName}".`,
            now,
          ),
        },
      });
    }
  } else if (lead) {
    // Dry run against a client that does not exist yet: the conversion would
    // happen, we just cannot name the id.
    leadConverted = true;
  }

  return {
    orderId: order.id,
    ref: order.ref,
    linked: true,
    clientId: dryRun && clientCreated ? null : clientId,
    clientName,
    clientCreated,
    filledClientFields,
    alreadyLinked: false,
    leadId: lead?.id ?? null,
    leadConverted,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// A person we are working becomes a person we invoice.
//
// Same three rules as an order, for the same reasons: the match is on the
// e-mail and never on the name; an existing client is filled in where it is
// blank and never overwritten; and a contact that already carries a client is
// left alone, so tapping "Make a client" twice cannot mint a second account.
//
// What it does NOT do is touch the person's own row beyond the link. A
// contact who became a client is still the contact — the business card, the
// consent note and the tasks are the record of how the sale happened.
// ─────────────────────────────────────────────────────────────────────────────

export type ContactClientResult = {
  contactId: string;
  clientId: string;
  clientName: string;
  /** A brand-new Client row was created. */
  clientCreated: boolean;
  /** The contact already carried this client — nothing was written. */
  alreadyLinked: boolean;
  /** Names of the previously-empty client fields filled from the contact. */
  filledClientFields: string[];
};

export async function linkContactToClient(
  db: Db,
  contactId: string,
  opts: { now?: Date } = {},
): Promise<ContactClientResult | null> {
  const now = opts.now ?? new Date();

  const contact = await db.contact.findUnique({
    where: { id: contactId },
    select: {
      id: true,
      name: true,
      company: true,
      email: true,
      phone: true,
      city: true,
      country: true,
      kind: true,
      convertedToClientId: true,
    },
  });
  if (!contact) return null;

  if (contact.convertedToClientId) {
    const client = await db.client.findUnique({
      where: { id: contact.convertedToClientId },
      select: { id: true, name: true },
    });
    if (client) {
      return {
        contactId: contact.id,
        clientId: client.id,
        clientName: client.name,
        clientCreated: false,
        alreadyLinked: true,
        filledClientFields: [],
      };
    }
    // The client was deleted (the FK is ON DELETE SET NULL, so this is a
    // stale id only inside one transaction): fall through and make a new one.
  }

  const email = normaliseEmail(contact.email);

  // A client with this e-mail is the same person. Archived ones count: someone
  // who stopped buying and came back is not a second account.
  const existing = email
    ? await db.client.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
        orderBy: [{ active: 'desc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          city: true,
          country: true,
        },
      })
    : null;

  // The name on an invoice is the business, if we know it. The person's own
  // name is the fallback — and it is what the old lead conversion used too
  // (`venue || name`), so the two cannot produce different accounts.
  const clientName = (contact.company ?? '').trim() || contact.name.trim();

  let clientId: string;
  let clientCreated = false;
  const filledClientFields: string[] = [];

  if (existing) {
    clientId = existing.id;
    const fill: Prisma.ClientUpdateInput = {};
    if (blank(existing.phone) && !blank(contact.phone)) {
      fill.phone = contact.phone!.trim();
      filledClientFields.push('phone');
    }
    if (blank(existing.city) && !blank(contact.city)) {
      fill.city = contact.city!.trim();
      filledClientFields.push('city');
    }
    if (blank(existing.country) && !blank(contact.country)) {
      fill.country = contact.country!.trim();
      filledClientFields.push('country');
    }
    if (filledClientFields.length) {
      await db.client.update({ where: { id: clientId }, data: fill });
    }
  } else {
    clientCreated = true;
    const created = await db.client.create({
      data: {
        name: clientName,
        email,
        phone: blank(contact.phone) ? null : contact.phone!.trim(),
        city: blank(contact.city) ? null : contact.city!.trim(),
        // NOT NULL with a default: an unknown country on an invoice is
        // Luxembourg, which is where all but a handful of these people are.
        country: blank(contact.country) ? 'Luxembourg' : contact.country!.trim(),
        notes: autoNote(null, `Created from ${contact.kind === 'supplier' ? 'a supplier' : 'a lead'} in People.`, now),
      },
      select: { id: true },
    });
    clientId = created.id;
  }

  // Guarded on the link still being empty, so two taps in the same second
  // cannot each write a different client.
  await db.contact.updateMany({
    where: { id: contact.id, convertedToClientId: null },
    data: { convertedToClientId: clientId },
  });
  // Whoever won that race is the answer, so the screen never shows a client
  // the person is not actually pointing at.
  const settled = await db.contact.findUnique({
    where: { id: contact.id },
    select: { convertedToClientId: true },
  });
  clientId = settled?.convertedToClientId ?? clientId;

  return {
    contactId: contact.id,
    clientId,
    clientName: existing ? existing.name : clientName,
    clientCreated,
    alreadyLinked: false,
    filledClientFields,
  };
}

/**
 * The manual override: attach an order to a client somebody picked by hand.
 *
 * People buy from a work address one week and a home address the next, so the
 * automatic match is sometimes the wrong person. This writes only the order's
 * clientId: it creates nothing, fills nothing and converts no lead, because the
 * choice came from a human who was looking at both records.
 */
export async function attachOrderToClient(
  db: Db,
  ref: string,
  clientId: string,
): Promise<{ ref: string; clientId: string; clientName: string }> {
  const normalised = ref.trim().toUpperCase();
  const order = await db.order.findUnique({
    where: { ref: normalised },
    select: { id: true, ref: true },
  });
  if (!order) throw new Error(`Order ${normalised} not found.`);

  const client = await db.client.findUnique({
    where: { id: clientId },
    select: { id: true, name: true },
  });
  if (!client) throw new Error('That client no longer exists. Pick another one.');

  await db.order.update({ where: { id: order.id }, data: { clientId: client.id } });
  return { ref: order.ref, clientId: client.id, clientName: client.name };
}

/** The other half of the override: the order goes back to belonging to nobody. */
export async function detachOrderFromClient(
  db: Db,
  ref: string,
): Promise<{ ref: string; previousClientId: string | null }> {
  const normalised = ref.trim().toUpperCase();
  const order = await db.order.findUnique({
    where: { ref: normalised },
    select: { id: true, ref: true, clientId: true },
  });
  if (!order) throw new Error(`Order ${normalised} not found.`);
  if (!order.clientId) return { ref: order.ref, previousClientId: null };

  await db.order.update({ where: { id: order.id }, data: { clientId: null } });
  return { ref: order.ref, previousClientId: order.clientId };
}

// ─────────────────────────────────────────────────────────────────────────────
// Lifetime figures for one person, used by the client detail page.
// "Paid" here is the same PAID | SHIPPED set the Orders summary strip uses, so
// the two screens cannot disagree about what a customer has spent.
// ─────────────────────────────────────────────────────────────────────────────

export type ClientOrderTotals = {
  paidCount: number;
  paidCents: number;
  firstOrderAt: Date | null;
  lastOrderAt: Date | null;
};

export async function clientOrderTotals(db: Db, clientId: string): Promise<ClientOrderTotals> {
  const agg = await db.order.aggregate({
    where: { clientId, status: { in: [...PAID_ORDER_STATUSES] } },
    _count: { _all: true },
    _sum: { totalCents: true },
    _min: { placedAt: true },
    _max: { placedAt: true },
  });
  return {
    paidCount: agg._count._all,
    paidCents: agg._sum.totalCents ?? 0,
    firstOrderAt: agg._min.placedAt ?? null,
    lastOrderAt: agg._max.placedAt ?? null,
  };
}

/** The same figures for a page full of clients, in one query. */
export async function clientOrderTotalsFor(
  db: Db,
  clientIds: string[],
): Promise<Map<string, ClientOrderTotals>> {
  const out = new Map<string, ClientOrderTotals>();
  if (clientIds.length === 0) return out;
  const rows = await db.order.groupBy({
    by: ['clientId'],
    where: { clientId: { in: clientIds }, status: { in: [...PAID_ORDER_STATUSES] } },
    _count: { _all: true },
    _sum: { totalCents: true },
    _min: { placedAt: true },
    _max: { placedAt: true },
  });
  for (const r of rows) {
    if (!r.clientId) continue;
    out.set(r.clientId, {
      paidCount: r._count._all,
      paidCents: r._sum.totalCents ?? 0,
      firstOrderAt: r._min.placedAt ?? null,
      lastOrderAt: r._max.placedAt ?? null,
    });
  }
  return out;
}
