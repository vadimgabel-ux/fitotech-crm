import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { centsToEur } from '@/lib/money';
import { fmtDateTimeLux } from '@/lib/date';
import { cn } from '@/lib/cn';
import { OrderStatusBadge } from '../OrderStatusBadge';
import { CopyButton } from '../CopyButton';
import { ShipOrderPanel } from '../ShipOrderPanel';
import { CancelOrderPanel } from '../CancelOrderPanel';
import { OrderClientPanel, type ClientOption } from '../OrderClientPanel';

export const dynamic = 'force-dynamic';

// A section heading used throughout the detail page.
function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-xs uppercase tracking-wide text-neutral-500 mb-2">{children}</div>
  );
}

function Row({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex justify-between gap-4 py-1',
        strong && 'pt-2 mt-2 border-t border-neutral-200 font-semibold text-base',
      )}
    >
      <span className={strong ? '' : 'text-neutral-600'}>{label}</span>
      <span className="tabular-nums text-right">{value}</span>
    </div>
  );
}

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ ref: string }>;
}) {
  const { ref } = await params;
  const order = await prisma.order.findUnique({
    where: { ref: decodeURIComponent(ref).trim().toUpperCase() },
    include: {
      items: { orderBy: { position: 'asc' } },
      client: { select: { id: true, name: true } },
    },
  });
  if (!order) notFound();

  // Choices for the manual override. Active clients, plus the one this order
  // already points at even if it has since been archived — otherwise the
  // picker would silently offer to move the order away from them.
  const clients: ClientOption[] = await prisma.client.findMany({
    where: order.clientId
      ? { OR: [{ active: true }, { id: order.clientId }] }
      : { active: true },
    orderBy: { name: 'asc' },
    take: 500,
    select: { id: true, name: true, email: true, city: true },
  });

  // Why this order belongs to nobody. A blank space here reads as a bug, and
  // the four reasons call for four different answers from the office.
  const unlinkedReason = order.clientId
    ? null
    : !order.customerEmail.trim()
      ? 'This order carries no e-mail address, so there is nothing to match a person on. Attach it by hand if you know who placed it.'
      : order.status === 'PENDING'
        ? 'Not matched yet — a client is found or created the moment Revolut confirms the payment.'
        : order.status === 'CANCELLED'
          ? 'A cancelled order is never matched to anybody. Attach it by hand if you need it on a client’s history.'
          : order.status === 'REFUNDED'
            ? 'A refunded order is not matched to anybody, because the money went back out.'
            : 'This paid order is not attached to anyone — it was detached by hand. Attach it to a client below.';

  const addressLines = [
    order.customerName,
    order.addressLine1,
    order.addressLine2,
    [order.postcode, order.city].filter(Boolean).join(' '),
    order.countryName ?? order.countryCode,
  ]
    .map((l) => (l ?? '').trim())
    .filter(Boolean);
  const hasAddress = addressLines.length > 1;

  const sumOfParts = order.subtotalCents + order.shippingCents + order.vatCents;
  const partsMatchTotal = sumOfParts === order.totalCents;

  // placed → paid → shipped. Cancelled / refunded are called out separately
  // rather than squeezed into the line, because they are an exit, not a step.
  const steps = [
    { label: 'Placed', at: order.placedAt },
    { label: 'Paid', at: order.paidAt },
    { label: 'Shipped', at: order.shippedAt },
  ];

  return (
    <div className="max-w-3xl mx-auto">
      <Link
        href="/orders"
        className="inline-flex items-center min-h-11 -ml-1 px-1 text-sm text-neutral-500 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
      >
        ← Orders
      </Link>

      <PageHeader
        title={order.ref}
        subtitle={`Placed ${fmtDateTimeLux(order.placedAt)} · ${order.language.toUpperCase()}`}
      />

      {/* ── State: badge, timeline, and the single primary action ───────── */}
      <Card className="mb-5">
        <CardBody>
          <div className="flex flex-wrap items-center gap-3">
            <OrderStatusBadge status={order.status} />
          </div>

          <ol className="mt-4 space-y-2 sm:flex sm:space-y-0 sm:gap-6">
            {steps.map((s) => {
              const done = !!s.at;
              return (
                <li key={s.label} className="flex items-center gap-2 text-sm">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'inline-flex items-center justify-center w-5 h-5 rounded-full border text-[11px] shrink-0',
                      done
                        ? 'bg-brand-600 border-brand-600 text-white'
                        : 'bg-white border-neutral-300 text-neutral-400',
                    )}
                  >
                    {done ? '✓' : '·'}
                  </span>
                  <span className={done ? 'text-neutral-900' : 'text-neutral-400'}>
                    {s.label}
                    {done && (
                      <span className="text-neutral-500 tabular-nums">
                        {' · '}
                        {fmtDateTimeLux(s.at as Date)}
                      </span>
                    )}
                    {!done && <span className="sr-only"> — not yet</span>}
                  </span>
                </li>
              );
            })}
          </ol>

          {order.status === 'CANCELLED' && order.cancelledAt && (
            <p className="mt-3 text-sm text-neutral-600">
              Cancelled {fmtDateTimeLux(order.cancelledAt)}.
            </p>
          )}
          {order.status === 'REFUNDED' && (
            <p className="mt-3 text-sm text-neutral-600">Refunded — the money went back to the customer.</p>
          )}

          {order.status === 'SHIPPED' && order.trackingNumber && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
              <div className="min-w-0">
                <div className="text-xs uppercase tracking-wide text-neutral-500">
                  {order.carrier || 'Tracking'}
                </div>
                <div className="font-medium tabular-nums break-all">{order.trackingNumber}</div>
              </div>
              <CopyButton
                text={order.trackingNumber}
                label="Copy"
                srLabel="Copy tracking number"
                className="ml-auto"
              />
            </div>
          )}

          <div className="mt-5 flex flex-col sm:flex-row sm:flex-wrap gap-2">
            {order.status === 'PAID' && <ShipOrderPanel orderRef={order.ref} />}
            {(order.status === 'PENDING' || order.status === 'PAID') && (
              <CancelOrderPanel orderRef={order.ref} />
            )}
            {order.status === 'PENDING' && (
              <p className="text-sm text-neutral-500 sm:self-center">
                Waiting for Revolut to confirm the payment. The website pushes the order again as
                soon as it does.
              </p>
            )}
          </div>
        </CardBody>
      </Card>

      {/* ── Client — whose order this is ───────────────────────────────── */}
      <Card className="mb-5">
        <CardBody>
          <SectionLabel>Client</SectionLabel>
          {order.client ? (
            <>
              <Link
                href={`/clients/${order.client.id}/edit`}
                className="inline-flex items-center min-h-11 -ml-1 px-1 rounded text-[15px] font-medium text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                {order.client.name} →
              </Link>
              <p className="text-sm text-neutral-600 max-w-prose">
                Their whole history — every order, invoice and cartridge — is on their client page.
              </p>
            </>
          ) : (
            <p className="text-sm text-neutral-600 max-w-prose">{unlinkedReason}</p>
          )}
          <OrderClientPanel
            orderRef={order.ref}
            clients={clients}
            current={order.client ? { id: order.client.id, name: order.client.name } : null}
          />
        </CardBody>
      </Card>

      {/* ── Items ──────────────────────────────────────────────────────── */}
      <Card className="mb-5 overflow-hidden">
        {order.items.length === 0 ? (
          <CardBody>
            <SectionLabel>Items</SectionLabel>
            <p className="text-sm text-neutral-500">
              No lines were pushed with this order. The totals below are what the shop charged.
            </p>
          </CardBody>
        ) : (
          <>
            {/* Phone: one card per line — nothing to scroll sideways for. */}
            <ul className="sm:hidden divide-y divide-neutral-200">
              {order.items.map((it) => (
                <li key={it.id} className="p-4">
                  <div className="font-medium text-neutral-900">{it.name}</div>
                  {it.sku && <div className="text-xs text-neutral-500">{it.sku}</div>}
                  <div className="mt-2 flex justify-between text-sm">
                    <span className="text-neutral-600 tabular-nums">
                      {it.quantity} × {centsToEur(it.unitPriceCents)}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {centsToEur(it.totalPriceCents)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            {/* Tablet and up: the same data as a table. */}
            <table className="hidden sm:table w-full text-sm">
              <caption className="sr-only">Order lines</caption>
              <thead className="bg-neutral-50 text-neutral-600 text-left">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">Item</th>
                  <th scope="col" className="px-4 py-2 font-medium text-right">Qty</th>
                  <th scope="col" className="px-4 py-2 font-medium text-right">Unit</th>
                  <th scope="col" className="px-4 py-2 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {order.items.map((it) => (
                  <tr key={it.id}>
                    <td className="px-4 py-2.5">
                      <div className="text-neutral-900">{it.name}</div>
                      {it.sku && <div className="text-xs text-neutral-500">{it.sku}</div>}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{it.quantity}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {centsToEur(it.unitPriceCents)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-medium">
                      {centsToEur(it.totalPriceCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Card>

      {/* ── Money ──────────────────────────────────────────────────────── */}
      <div className="flex justify-end mb-5">
        <div className="w-full sm:w-80 bg-white rounded-xl border border-neutral-200 p-4 text-sm">
          <Row label="Subtotal" value={centsToEur(order.subtotalCents)} />
          <Row label="Shipping" value={centsToEur(order.shippingCents)} />
          <Row label="VAT" value={centsToEur(order.vatCents)} />
          <Row label={`Total (${order.currency})`} value={centsToEur(order.totalCents)} strong />
          {!partsMatchTotal && (
            <p className="mt-2 text-xs text-amber-800">
              The parts add up to {centsToEur(sumOfParts)} — the shop charged{' '}
              {centsToEur(order.totalCents)}. The total is what the customer paid.
            </p>
          )}
        </div>
      </div>

      {/* ── Shipping + contact ─────────────────────────────────────────── */}
      <div className="grid sm:grid-cols-2 gap-5 mb-5">
        <Card>
          <CardBody>
            <SectionLabel>Ship to</SectionLabel>
            {hasAddress ? (
              <>
                <address className="not-italic text-[15px] leading-relaxed text-neutral-900">
                  {addressLines.map((line, i) => (
                    <span key={i} className="block">{line}</span>
                  ))}
                </address>
                <CopyButton
                  text={addressLines.join('\n')}
                  label="Copy address"
                  srLabel={`Copy shipping address for ${order.ref}`}
                  className="mt-3"
                />
              </>
            ) : (
              <p className="text-sm text-neutral-500">
                No address on file. The shop pushes it with the order — ask the customer if it is
                still missing once the order is paid.
              </p>
            )}
            {order.note && (
              <div className="mt-4">
                <SectionLabel>Customer note</SectionLabel>
                <p className="text-sm text-neutral-700 whitespace-pre-line">{order.note}</p>
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <SectionLabel>Contact</SectionLabel>
            <div className="text-[15px] text-neutral-900">{order.customerName}</div>
            <div className="mt-2 flex flex-col gap-1">
              <a
                href={`mailto:${order.customerEmail}?subject=${encodeURIComponent(`Your Fitotech order ${order.ref}`)}`}
                className="inline-flex items-center min-h-11 text-brand-700 hover:underline break-all focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
              >
                {order.customerEmail}
              </a>
              {order.customerPhone && (
                <a
                  href={`tel:${order.customerPhone.replace(/[^\d+]/g, '')}`}
                  className="inline-flex items-center min-h-11 text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
                >
                  {order.customerPhone}
                </a>
              )}
            </div>
            <div className="mt-3 text-xs text-neutral-500">
              Ordered in {order.language.toUpperCase()}
              {order.clientIp ? ` · ${order.clientIp}` : ''}
            </div>
            {order.deviceName && (
              <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50 px-3.5 py-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">
                  Bought from a module
                </div>
                <div className="mt-0.5 text-[15px] font-medium text-neutral-900">
                  {order.deviceName}
                  {order.deviceClient ? (
                    <span className="font-normal text-neutral-600"> · {order.deviceClient}</span>
                  ) : null}
                </div>
                <div className="mt-0.5 text-xs text-neutral-500">
                  Placed from the QR page of this M30 — the owner shown is the one the module is
                  bound to in the equipment app.
                </div>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* ── Payment ────────────────────────────────────────────────────── */}
      <Card className="mb-5">
        <CardBody>
          <SectionLabel>Payment</SectionLabel>
          {order.revolutOrderId || order.revolutCheckoutUrl ? (
            <div className="space-y-3 text-sm">
              {order.revolutOrderId && (
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-neutral-500">Revolut order id</div>
                    <div className="font-medium tabular-nums break-all">{order.revolutOrderId}</div>
                  </div>
                  <CopyButton
                    text={order.revolutOrderId}
                    label="Copy"
                    srLabel="Copy Revolut order id"
                    className="ml-auto"
                  />
                </div>
              )}
              {order.revolutCheckoutUrl && (
                <a
                  href={order.revolutCheckoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center min-h-11 text-brand-700 hover:underline break-all focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
                >
                  Open the checkout link ↗
                </a>
              )}
            </div>
          ) : (
            <p className="text-sm text-neutral-500">
              No Revolut reference on this order — it was not paid through the shop checkout.
            </p>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
