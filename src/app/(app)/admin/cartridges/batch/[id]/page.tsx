import { Fragment } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { Button } from '@/components/ui/Button';
import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { fmtDate } from '@/lib/date';
import { recallBatch, deleteBatch } from '../../actions';
import { PrintStickersButton } from './PrintStickersButton';
import { PrintDirectAllButton } from './PrintDirectAllButton';
import { NotesCell } from '../../../../cartridges/NotesCell';
import { signPrintUrl } from '@/lib/print-sign';

export const dynamic = 'force-dynamic';

const statusBadge: Record<string, string> = {
  STOCK:     'bg-blue-100 text-blue-800',
  SOLD:      'bg-amber-100 text-amber-800',
  IN_USE:    'bg-emerald-100 text-emerald-800',
  COMPLETED: 'bg-gray-100 text-gray-700',
  EXPIRED:   'bg-orange-100 text-orange-800',
  RECALLED:  'bg-rose-100 text-rose-800',
};

// The user sees words, not database enums (ui-guidelines §10).
const STATUS_LABEL: Record<string, string> = {
  STOCK: 'In stock',
  SOLD: 'Sold',
  IN_USE: 'In use',
  COMPLETED: 'Completed',
  EXPIRED: 'Expired',
  RECALLED: 'Recalled',
};

export default async function BatchDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const isAdmin = user.role === 'ADMIN';
  const { id } = await params;

  const batch = await prisma.cartridgeBatch.findUnique({
    where: { id },
    include: {
      plantType: true,
      createdBy: { select: { name: true } },
      lastPrintedBy: { select: { name: true } },
      cartridges: {
        orderBy: [{ arucoIdL: 'asc' }, { arucoIdR: 'asc' }],
        include: { soldToClient: { select: { id: true, name: true } } },
      },
    },
  });
  if (!batch) notFound();

  // Build the signed PNG URL for the "Print direct" button. We serve PNG
  // (not PDF) for this path because Big Sur's cgpdftoraster filter crashes
  // on @react-pdf-generated PDFs — PNG goes through cgimagetoraster which
  // is stable. The PNG is rendered server-side via Ghostscript.
  //
  // signedPngUrl is the BASE — the client iterates cart=0..N-1 and invokes
  // fitotech-print:// once per cartridge.
  const { sig, exp } = signPrintUrl(batch.id);
  const base = process.env.APP_BASE_URL || 'https://crm.fitotech.lu';
  const signedPngUrl = `${base}/admin/cartridges/batch/${batch.id}/stickers.png?sig=${sig}&exp=${exp}`;

  return (
    <div>
      <PageHeader
        title={batch.code}
        subtitle={`${batch.plantType.name} · ${batch.totalCount} cartridges · ${fmtDate(batch.producedAt)}`}
        actions={
          <>
            <PrintDirectAllButton signedBaseUrl={signedPngUrl} count={batch.cartridges.length} />
            <Link
              href="/print-helper"
              className="inline-flex items-center justify-center min-h-11 min-w-11 rounded-full text-sm text-gray-600 hover:text-brand-700 self-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              aria-label="How to install PrintLabel.app"
            >
              (?)
            </Link>
            <PrintStickersButton
              url={`/admin/cartridges/batch/${batch.id}/stickers.pdf`}
              count={batch.totalCount}
            />
            <Link href="/cartridges?view=inventory">
              <Button variant="secondary" size="md">← Back</Button>
            </Link>
          </>
        }
      />

      {batch.notes && (
        <Card className="mb-4"><CardBody>
          <div className="text-xs uppercase tracking-wide text-gray-500 font-semibold mb-1">Notes</div>
          <div className="text-sm">{batch.notes}</div>
        </CardBody></Card>
      )}

      {/* Reprint warning — flags any batch whose stickers.pdf/png has been
          fetched more than once. Duplicate physical stickers (same batch
          printed twice) collide in the field: two cartridges sharing an
          (arucoIdL, arucoIdR) pair confuse ArUco device attribution, since
          the CRM can only bind the pair to one cartridge row. */}
      {batch.printCount > 1 && (
        <Card className="mb-4 border-amber-300 bg-amber-50">
          <CardBody>
            <div className="flex items-start gap-3">
              <div className="text-2xl leading-none">⚠️</div>
              <div className="flex-1">
                <div className="font-semibold text-amber-900 mb-1">
                  This batch has been printed {batch.printCount} times
                </div>
                <div className="text-sm text-amber-800 space-y-0.5">
                  <div>First printed: {batch.firstPrintedAt ? fmtDate(batch.firstPrintedAt) : '—'}</div>
                  <div>Last printed: {batch.lastPrintedAt ? fmtDate(batch.lastPrintedAt) : '—'}{batch.lastPrintedBy?.name ? ` · by ${batch.lastPrintedBy.name}` : ''}</div>
                </div>
                <div className="text-xs text-amber-700 mt-2 leading-relaxed">
                  Reprints create physical duplicates — two cartridges sharing the same ArUco pair will
                  fight for the same CRM row, and ArUco device attribution will race whoever scans first.
                  If this reprint is intentional (e.g. lost sheet), consider recalling the earlier stickers.
                </div>
              </div>
            </div>
          </CardBody>
        </Card>
      )}
      {batch.printCount === 1 && batch.firstPrintedAt && (
        <div className="mb-4 text-xs text-gray-500">
          Printed once on {fmtDate(batch.firstPrintedAt)}.
        </div>
      )}

      {/* Desktop: the table. Mobile: one card per cartridge, because at 390 px
          the seven columns were a 1000 px sideways scroll with the status
          scrolled off the left edge. (ui-guidelines §5) */}
      <Card className="overflow-hidden">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">
              Cartridges in batch {batch.code}, by ArUco pair
            </caption>
            <thead className="bg-gray-50 border-b border-gray-200 text-left text-gray-600">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">Status</th>
                <th scope="col" className="px-4 py-2 font-medium">Valid until</th>
                <th scope="col" className="px-4 py-2 font-medium">Sold to</th>
                <th scope="col" className="px-4 py-2 font-medium">First seen</th>
                <th scope="col" className="px-4 py-2 font-medium">Device · slot</th>
                <th scope="col" className="px-4 py-2 font-medium">Completed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {batch.cartridges.map((c) => {
                const expired = c.expiresAt && c.expiresAt < new Date() && c.status !== 'IN_USE' && c.status !== 'COMPLETED';
                return (
                  <Fragment key={c.id}>
                    <tr className="hover:bg-gray-50 focus-within:bg-gray-50">
                      <td className="px-4 py-2.5">
                        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${statusBadge[c.status] || 'bg-gray-100 text-gray-700'}`}>
                          {STATUS_LABEL[c.status] ?? c.status}
                        </span>
                      </td>
                      <td className={`px-4 py-2.5 text-xs tabular-nums whitespace-nowrap ${expired ? 'text-rose-700 font-semibold' : 'text-gray-600'}`}>
                        {c.expiresAt ? fmtDate(c.expiresAt) : '—'}{expired ? ' ⚠ expired' : ''}
                      </td>
                      <td className="px-4 py-2.5">
                        {c.soldToClient ? <Link href={`/clients/${c.soldToClient.id}/edit`} className="rounded text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">{c.soldToClient.name}</Link> : <span className="text-gray-500">—</span>}
                      </td>
                      <td className="px-4 py-2.5 text-gray-500 text-xs tabular-nums whitespace-nowrap">{c.firstSeenAt ? fmtDate(c.firstSeenAt) : '—'}</td>
                      <td className="px-4 py-2.5 text-gray-500 text-xs whitespace-nowrap">{c.firstSeenDeviceId != null ? `D${c.firstSeenDeviceId} · slot ${c.firstSeenSlot}` : '—'}</td>
                      <td className="px-4 py-2.5 text-gray-500 text-xs tabular-nums whitespace-nowrap">{c.completedAt ? fmtDate(c.completedAt) : '—'}</td>
                    </tr>
                    {/* Long free text gets its own row rather than a 24 rem
                        column — a panel is not a column (§5). */}
                    <tr className="hover:bg-gray-50">
                      <td colSpan={6} className="px-4 pb-3 pt-0">
                        <NotesCell cartridgeId={c.id} initial={c.experimentNotes} label={`Notes for cartridge ${c.arucoIdL}/${c.arucoIdR}`} />
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        <ul className="md:hidden divide-y divide-gray-100">
          {batch.cartridges.map((c) => {
            const expired = c.expiresAt && c.expiresAt < new Date() && c.status !== 'IN_USE' && c.status !== 'COMPLETED';
            return (
              <li key={c.id} className="p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${statusBadge[c.status] || 'bg-gray-100 text-gray-700'}`}>
                    {STATUS_LABEL[c.status] ?? c.status}
                  </span>
                  <span className="shrink-0 text-sm font-medium text-gray-900 tabular-nums">
                    {c.arucoIdL} / {c.arucoIdR}
                  </span>
                </div>
                <div className="mt-1.5 text-xs text-gray-500 tabular-nums">
                  {c.expiresAt ? `Valid until ${fmtDate(c.expiresAt)}` : 'No expiry'}
                  {expired ? ' · ⚠ expired' : ''}
                  {c.firstSeenDeviceId != null ? ` · D${c.firstSeenDeviceId} slot ${c.firstSeenSlot}` : ''}
                </div>
                {c.soldToClient && (
                  <div className="mt-1 text-xs">
                    <span className="text-gray-500">Sold to </span>
                    <Link
                      href={`/clients/${c.soldToClient.id}/edit`}
                      className="inline-flex items-center min-h-11 rounded text-sm text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      {c.soldToClient.name}
                    </Link>
                  </div>
                )}
                <div className="mt-2">
                  <NotesCell cartridgeId={c.id} initial={c.experimentNotes} label={`Notes for cartridge ${c.arucoIdL}/${c.arucoIdR}`} showLabel />
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      {/* Manage batch — admin-only (recall/delete are destructive) */}
      {isAdmin && (() => {
        const recallable = batch.cartridges.filter((c) => c.status === 'STOCK' || c.status === 'SOLD').length;
        const used = batch.cartridges.filter((c) => c.status === 'IN_USE' || c.status === 'COMPLETED').length;
        const canDelete = used === 0;
        return (
          <Card className="mt-6 border-rose-200">
            <CardBody>
              <div className="font-display font-semibold text-lg mb-2">⚠️ Manage batch</div>
              <div className="text-sm text-gray-600 mb-3">{recallable} recallable · {used} used (cannot be deleted)</div>
              <div className="flex gap-3 flex-wrap">
                {recallable > 0 && (
                  <form action={async () => { 'use server'; await recallBatch(batch.id); }}>
                    <ConfirmSubmitButton
                      variant="secondary"
                      confirmVariant="primary"
                      title={`Recall ${recallable} ${recallable === 1 ? 'cartridge' : 'cartridges'}?`}
                      consequence={
                        <>
                          The {recallable} unused{' '}
                          {recallable === 1 ? 'cartridge' : 'cartridges'} in{' '}
                          <strong className="font-semibold">{batch.code}</strong> (in stock and sold)
                          become <strong className="font-semibold">Recalled</strong>.{' '}
                          {used > 0 && (
                            <>
                              The {used} already in use or completed{' '}
                              {used === 1 ? 'is' : 'are'} untouched.{' '}
                            </>
                          )}
                          This can be reversed by hand.
                        </>
                      }
                      confirmLabel="Recall cartridges"
                      cancelLabel="Keep them"
                      pendingLabel="Recalling…"
                    >
                      Recall {recallable} unused {recallable === 1 ? 'cartridge' : 'cartridges'}
                    </ConfirmSubmitButton>
                  </form>
                )}
                {canDelete ? (
                  <form action={async () => { 'use server'; await deleteBatch(batch.id); }}>
                    <ConfirmSubmitButton
                      variant="secondary"
                      title={`Delete batch ${batch.code}?`}
                      consequence={
                        <>
                          This deletes batch{' '}
                          <strong className="font-semibold">{batch.code}</strong> and all{' '}
                          <strong className="font-semibold tabular-nums">
                            {batch.cartridges.length}
                          </strong>{' '}
                          {batch.cartridges.length === 1 ? 'cartridge' : 'cartridges'} in it, with
                          their notes and harvest weights.{' '}
                          <strong className="font-semibold">This cannot be undone.</strong> Recall the
                          batch instead to keep the history.
                        </>
                      }
                      confirmLabel="Delete batch"
                      cancelLabel="Keep the batch"
                      pendingLabel="Deleting…"
                    >
                      Delete batch + {batch.cartridges.length}{' '}
                      {batch.cartridges.length === 1 ? 'cartridge' : 'cartridges'}
                    </ConfirmSubmitButton>
                  </form>
                ) : (
                  <div>
                    <Button variant="secondary" size="md" disabled>
                      Delete batch
                    </Button>
                    <p className="mt-1 text-xs text-gray-600 max-w-prose">
                      {used} of these cartridges are in use or completed, so the batch cannot be
                      deleted. Recall the unused ones instead.
                    </p>
                  </div>
                )}
              </div>
              <div className="text-xs text-gray-500 mt-3">
                <b>Recall</b> keeps history (status → RECALLED), used for bad seed lots.<br/>
                <b>Delete</b> wipes batch + cartridges — only for test batches that were never installed.
              </div>
            </CardBody>
          </Card>
        );
      })()}
    </div>
  );
}
