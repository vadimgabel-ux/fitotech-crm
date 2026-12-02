// Orders external API — bearer CRM_API_TOKEN.
//   POST /api/external/orders  → create or update one webshop order (keyed on `ref`)
//   GET  /api/external/orders  → list orders (optional ?status= & ?limit=)
//
// Fed by the public website (Astro shop). The site pushes the SAME order more
// than once by design: first when the customer places it (status "pending"),
// then when Revolut confirms the payment (status "paid") — and Revolut retries
// its webhook, so the paid push can arrive several times. Everything here is
// therefore keyed on `ref` ("F-HH4297") and idempotent: a repeat call updates
// the existing row in place and never produces a second order.
//
// Two things the update deliberately refuses to do:
//   1. Regress the status. Statuses are ranked (see RANK) and only a higher
//      rank wins, so a late "pending" retry can't un-pay an order and a
//      re-push can't un-ship one that the office already handed to a carrier.
//   2. Wipe the lines. `items` is only replaced when the caller actually sends
//      an items array, so a payment-only webhook push keeps the basket.
//
// Money is passed through exactly as the shop computed it (integer cents, VAT
// already inside total_cents). We never recompute it — the shop's number is
// what the customer was charged.
//
// When a push leaves the order PAID (or SHIPPED), the order is also matched to
// a Client by e-mail — see src/lib/order-client.ts, which owns that decision
// and is shared with the backfill and the manual override so there is only one
// definition of how a buyer becomes a person. It runs inside the same
// transaction as the status change and is idempotent, so a retried webhook
// cannot produce a second client.
//
// Before this route existed the site pushed paid orders to /api/external/leads,
// where they were merged into any open lead with the same e-mail and effectively
// disappeared. Orders now have their own home; leads stay a sales pipeline.

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma, type OrderStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';
import { isPaidStatus, linkOrderToClient } from '@/lib/order-client';

export const runtime = 'nodejs';

const STATUSES = ['PENDING', 'PAID', 'SHIPPED', 'CANCELLED', 'REFUNDED'] as const;

// Status progression. An incoming push may only move an order forward, so a
// retried "pending" never un-pays and a re-push never un-ships. PAID outranks
// CANCELLED on purpose: if the money actually arrived, that is the truth.
const RANK: Record<OrderStatus, number> = {
  PENDING: 0,
  CANCELLED: 1,
  PAID: 2,
  SHIPPED: 3,
  REFUNDED: 4,
};

// The shop's SQLite columns are snake_case; accept those names as the canonical
// wire format (1:1 with its `orders` table) and camelCase as an alias, so the
// site can push a row almost verbatim.
// Note `name` means the customer on an order and the product on a line, so the
// two maps must stay separate — one must never be applied to the other's keys.
const ORDER_ALIASES: Record<string, string> = {
  id: 'ref',
  order_ref: 'ref',
  name: 'customerName',
  email: 'customerEmail',
  phone: 'customerPhone',
  customer_name: 'customerName',
  customer_email: 'customerEmail',
  customer_phone: 'customerPhone',
  address_line1: 'addressLine1',
  address_line2: 'addressLine2',
  post_code: 'postcode',
  postal_code: 'postcode',
  country_code: 'countryCode',
  country_name: 'countryName',
  subtotal_cents: 'subtotalCents',
  shipping_cents: 'shippingCents',
  vat_cents: 'vatCents',
  total_cents: 'totalCents',
  revolut_order_id: 'revolutOrderId',
  revolut_checkout: 'revolutCheckoutUrl',
  revolut_checkout_url: 'revolutCheckoutUrl',
  client_ip: 'clientIp',
  created_at: 'placedAt',
  device_id: 'deviceId',
  device_name: 'deviceName',
  device_client: 'deviceClient',
  placed_at: 'placedAt',
  paid_at: 'paidAt',
  order_items: 'items',
  lines: 'items',
};

const ITEM_ALIASES: Record<string, string> = {
  unit_price_cents: 'unitPriceCents',
  total_price_cents: 'totalPriceCents',
  qty: 'quantity',
};

function rename(input: unknown, aliases: Record<string, string>): unknown {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return input;
  const src = input as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(src)) {
    const key = aliases[k] ?? k;
    // An explicit camelCase key always wins over a snake_case alias of it.
    if (key !== k && key in src) continue;
    out[key] = v;
  }
  return out;
}

function normalisePayload(input: unknown): unknown {
  const order = rename(input, ORDER_ALIASES) as Record<string, unknown>;
  if (!order || typeof order !== 'object') return input;
  if (Array.isArray(order.items)) {
    order.items = order.items.map((it) => rename(it, ITEM_ALIASES));
  }
  return order;
}

const cents = z.number().int().min(0).max(100_000_000);
const str = (max: number) => z.string().trim().max(max);

const itemSchema = z.object({
  sku: str(64).optional().nullable(),
  name: str(300).min(1, 'item name is required'),
  quantity: z.number().int().min(1).max(100_000).default(1),
  unitPriceCents: cents.default(0),
  totalPriceCents: cents.optional(),
});

const orderSchema = z.object({
  ref: str(40).min(1, 'ref is required'),
  status: str(20).optional(),

  customerName: str(200).min(1, 'name is required'),
  customerEmail: z.string().trim().max(200).email('valid email is required'),
  customerPhone: str(60).optional().nullable(),

  addressLine1: str(200).optional().nullable(),
  addressLine2: str(200).optional().nullable(),
  city: str(120).optional().nullable(),
  postcode: str(32).optional().nullable(),
  countryCode: str(8).optional().nullable(),
  countryName: str(120).optional().nullable(),
  note: str(2000).optional().nullable(),

  subtotalCents: cents.default(0),
  shippingCents: cents.default(0),
  vatCents: cents.default(0),
  totalCents: cents.default(0),
  currency: str(3).optional(),

  language: str(10).optional(),
  clientIp: str(64).optional().nullable(),

  revolutOrderId: str(120).optional().nullable(),
  revolutCheckoutUrl: str(600).optional().nullable(),

  placedAt: z.string().trim().optional(),
  paidAt: z.string().trim().optional().nullable(),

  // The M30 the order was placed from (QR page → shop). Absent for an
  // ordinary web order.
  deviceId: z.number().int().min(1).optional().nullable(),
  deviceName: str(120).optional().nullable(),
  deviceClient: str(200).optional().nullable(),

  items: z.array(itemSchema).max(200).optional(),
});

function toStatus(raw: string | undefined): OrderStatus | null {
  const v = (raw ?? '').trim().toUpperCase();
  return (STATUSES as readonly string[]).includes(v) ? (v as OrderStatus) : null;
}

// Tolerate ISO strings, "2026-11-28 13:20:43" (SQLite's default) and unix seconds.
function toDate(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;
  if (/^\d{9,13}$/.test(s)) {
    const n = Number(s);
    const d = new Date(s.length > 10 ? n : n * 1000);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(/^\d{4}-\d{2}-\d{2} /.test(s) ? s.replace(' ', 'T') + 'Z' : s);
  return Number.isNaN(d.getTime()) ? null : d;
}

const nullable = (v: string | null | undefined) => {
  const s = (v ?? '').trim();
  return s.length ? s : null;
};

export async function POST(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = orderSchema.safeParse(normalisePayload(json));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return NextResponse.json({ error: `${where}${issue?.message ?? 'Invalid data'}` }, { status: 400 });
  }
  const d = parsed.data;

  const ref = d.ref.toUpperCase();
  const incoming = toStatus(d.status) ?? 'PENDING';
  const cc = nullable(d.countryCode);
  const countryCode = cc && /^[A-Za-z]{2}$/.test(cc) ? cc.toUpperCase() : null;
  const placedAt = toDate(d.placedAt);
  const paidAtGiven = toDate(d.paidAt);

  // Shop-owned fields — safe to overwrite on every push.
  const shopFields = {
    customerName: d.customerName,
    customerEmail: d.customerEmail.toLowerCase(),
    customerPhone: nullable(d.customerPhone),
    addressLine1: nullable(d.addressLine1),
    addressLine2: nullable(d.addressLine2),
    city: nullable(d.city),
    postcode: nullable(d.postcode),
    countryCode,
    countryName: nullable(d.countryName),
    note: nullable(d.note),
    subtotalCents: d.subtotalCents,
    shippingCents: d.shippingCents,
    vatCents: d.vatCents,
    totalCents: d.totalCents,
    currency: (nullable(d.currency) ?? 'EUR').toUpperCase().slice(0, 3),
    language: (nullable(d.language) ?? 'en').toLowerCase().slice(0, 2),
    clientIp: nullable(d.clientIp),
    revolutOrderId: nullable(d.revolutOrderId),
    revolutCheckoutUrl: nullable(d.revolutCheckoutUrl),
    // Only written when the shop sends a module. A later push that omits it
    // (an older shop build, a hand-made catch-up) must not erase the origin.
    ...(nullable(d.deviceName)
      ? {
          deviceId: d.deviceId ?? null,
          deviceName: nullable(d.deviceName),
          deviceClient: nullable(d.deviceClient),
        }
      : {}),
  };

  const itemRows = (d.items ?? []).map((it, i) => ({
    sku: nullable(it.sku),
    name: it.name,
    quantity: it.quantity,
    unitPriceCents: it.unitPriceCents,
    totalPriceCents: it.totalPriceCents ?? it.unitPriceCents * it.quantity,
    position: i,
  }));

  try {
    const { id, created, status, clientId } = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { ref },
        select: { id: true, status: true, paidAt: true },
      });

      if (!existing) {
        const order = await tx.order.create({
          data: {
            ref,
            status: incoming,
            ...shopFields,
            ...(placedAt ? { placedAt } : {}),
            paidAt: paidAtGiven ?? (incoming === 'PAID' ? new Date() : null),
            ...(itemRows.length ? { items: { create: itemRows } } : {}),
          },
          select: { id: true, status: true },
        });
        // A shop that pushes an order already paid (or a hand-made catch-up
        // push) arrives here, so the match runs on create as well as on update.
        const link = isPaidStatus(order.status)
          ? await linkOrderToClient(tx, { id: order.id })
          : null;
        return {
          id: order.id,
          created: true,
          status: order.status,
          clientId: link?.clientId ?? null,
        };
      }

      // Forward-only status. A retried "pending" must not un-pay the order and
      // a re-push must not un-ship one the office already dispatched.
      const status = RANK[incoming] > RANK[existing.status] ? incoming : existing.status;
      const paidAt =
        existing.paidAt ?? paidAtGiven ?? (status === 'PAID' || status === 'SHIPPED' ? new Date() : null);

      const order = await tx.order.update({
        where: { id: existing.id },
        data: {
          status,
          paidAt,
          ...shopFields,
          ...(placedAt ? { placedAt } : {}),
        },
        select: { id: true, status: true },
      });

      // Only touch the basket when the caller actually sent one.
      if (d.items) {
        await tx.orderItem.deleteMany({ where: { orderId: existing.id } });
        if (itemRows.length) {
          await tx.orderItem.createMany({
            data: itemRows.map((r) => ({ ...r, orderId: existing.id })),
          });
        }
      }

      // The status has just settled, so this is the moment the order either
      // became a purchase or stayed something else. linkOrderToClient does the
      // deciding (paid-only, e-mail-only) and is idempotent, so a retried
      // Revolut webhook re-enters it and changes nothing.
      const link = isPaidStatus(order.status)
        ? await linkOrderToClient(tx, { id: order.id })
        : null;

      return {
        id: order.id,
        created: false,
        status: order.status,
        clientId: link?.clientId ?? null,
      };
    });

    return NextResponse.json({ ok: true, id, ref, status, created, clientId });
  } catch (e) {
    // Two simultaneous pushes of the same new ref: the loser hits the unique
    // index. Treat it as the update it really is rather than a 500.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      const order = await prisma.order.findUnique({
        where: { ref },
        select: { id: true, status: true, clientId: true },
      });
      if (order) {
        return NextResponse.json({
          ok: true,
          id: order.id,
          ref,
          status: order.status,
          created: false,
          clientId: order.clientId,
        });
      }
    }
    console.error('[external/orders] POST failed', e);
    return NextResponse.json({ error: 'Could not save order' }, { status: 500 });
  }
}

export async function GET(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  const url = new URL(req.url);
  const status = toStatus(url.searchParams.get('status') ?? undefined);
  const rawStatus = url.searchParams.get('status');
  if (rawStatus && !status) {
    return NextResponse.json(
      { error: `Unknown status "${rawStatus}" — expected one of ${STATUSES.join(', ')}` },
      { status: 400 },
    );
  }
  const limitRaw = Number(url.searchParams.get('limit') ?? '200');
  const take = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.trunc(limitRaw), 1), 500) : 200;

  const orders = await prisma.order.findMany({
    where: status ? { status } : {},
    orderBy: { placedAt: 'desc' },
    take,
    include: { items: { orderBy: { position: 'asc' } } },
  });
  return NextResponse.json({ orders });
}
