import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { Button } from '@/components/ui/Button';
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
            <Link href="/print-helper" className="text-xs text-gray-500 hover:text-brand-600 self-center" title="Как установить PrintLabel.app">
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

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-200 text-left text-gray-600">
            <tr>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Valid until</th>
              <th className="py-2 pr-3">Sold to</th>
              <th className="py-2 pr-3">First seen</th>
              <th className="py-2 pr-3">Device · slot</th>
              <th className="py-2 pr-3">Completed</th>
              <th className="py-2 pr-3 w-[24rem]">Notes</th>
            </tr>
          </thead>
          <tbody>
            {batch.cartridges.map((c) => {
              const expired = c.expiresAt && c.expiresAt < new Date() && c.status !== 'IN_USE' && c.status !== 'COMPLETED';
              return (
              <tr key={c.id} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="py-2 pr-3">
                  <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${statusBadge[c.status] || 'bg-gray-100'}`}>
                    {c.status}
                  </span>
                </td>
                <td className={`py-2 pr-3 text-xs ${expired ? 'text-rose-700 font-semibold' : 'text-gray-600'}`}>
                  {c.expiresAt ? fmtDate(c.expiresAt) : '—'}{expired ? ' ⚠' : ''}
                </td>
                <td className="py-2 pr-3">
                  {c.soldToClient ? <Link href={`/clients/${c.soldToClient.id}/edit`} className="text-brand-600 hover:underline">{c.soldToClient.name}</Link> : <span className="text-gray-400">—</span>}
                </td>
                <td className="py-2 pr-3 text-gray-500 text-xs">{c.firstSeenAt ? fmtDate(c.firstSeenAt) : '—'}</td>
                <td className="py-2 pr-3 text-gray-500 text-xs">{c.firstSeenDeviceId != null ? `D${c.firstSeenDeviceId} · slot ${c.firstSeenSlot}` : '—'}</td>
                <td className="py-2 pr-3 text-gray-500 text-xs">{c.completedAt ? fmtDate(c.completedAt) : '—'}</td>
                <td className="py-2 pr-3 align-top">
                  <NotesCell cartridgeId={c.id} initial={c.experimentNotes} />
                </td>
              </tr>
            );})}
          </tbody>
        </table>
      </div>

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
                    <Button type="submit" variant="secondary" size="md">
                      🚫 Recall {recallable} unused cartridges (STOCK + SOLD → RECALLED)
                    </Button>
                  </form>
                )}
                {canDelete ? (
                  <form action={async () => { 'use server'; await deleteBatch(batch.id); }}>
                    <Button type="submit" variant="secondary" size="md">
                      🗑️ Delete batch + {batch.cartridges.length} cartridges
                    </Button>
                  </form>
                ) : (
                  <Button variant="secondary" size="md" disabled title="Has used cartridges — recall instead">
                    🗑️ Delete (disabled)
                  </Button>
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
