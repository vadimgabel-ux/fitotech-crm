import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { fmtDate } from '@/lib/date';
import { updateExperimentJournal } from '../../cartridges/actions';

export const dynamic = 'force-dynamic';

// Edit form for the three journal fields on a single completed cartridge.
// Read-only meta (batch / plant / dates / pair) is shown above the form so
// the operator has full context while typing.
export default async function ExperimentEditPage({
  params,
}: {
  params: Promise<{ cartridgeId: string }>;
}) {
  await requireAdmin();
  const { cartridgeId } = await params;

  // We need closingPhotoData only as a size hint and a "stored?" boolean — we
  // don't want to embed the bytes into the HTML. So pull it in this query (the
  // page is force-dynamic and there's exactly one row), then derive the flags.
  const c = await prisma.cartridge.findUnique({
    where: { id: cartridgeId },
    include: {
      plantType: { select: { name: true } },
      batch: { select: { id: true, code: true, producedAt: true } },
    },
  });
  if (!c) notFound();
  const hasStoredPhoto = c.closingPhotoData != null && c.closingPhotoData.length > 0;
  const storedPhotoBytes = hasStoredPhoto ? c.closingPhotoData!.length : 0;
  const fmtBytes = (n: number) =>
    n >= 1024 * 1024
      ? `${(n / 1024 / 1024).toFixed(2)} MB`
      : n >= 1024
      ? `${(n / 1024).toFixed(1)} KB`
      : `${n} B`;

  const plantedAt = c.firstSeenAt ?? c.batch.producedAt;
  const plantedSource = c.firstSeenAt ? 'first seen by FitoTech' : 'batch production date';
  const isCompleted = c.status === 'COMPLETED';

  return (
    <div>
      <PageHeader
        title={`Experiment · ${c.batch.code}`}
        subtitle={`${c.plantType.name} · pair #${c.arucoIdL}/#${c.arucoIdR}`}
        actions={
          <Link href="/admin/experiments">
            <Button variant="secondary" size="md">
              ← Back to journal
            </Button>
          </Link>
        }
      />

      <Card className="mb-4">
        <CardBody>
          <dl className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wide text-gray-500 font-semibold">Status</dt>
              <dd className="mt-0.5">{c.status}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-gray-500 font-semibold">Device</dt>
              <dd className="mt-0.5">
                {c.firstSeenDeviceName ?? (c.firstSeenDeviceId != null ? `#${c.firstSeenDeviceId}` : '—')}
                {c.firstSeenSlot != null && (
                  <span className="block text-[10px] text-gray-400 uppercase">slot {c.firstSeenSlot}</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-gray-500 font-semibold">Planted</dt>
              <dd className="mt-0.5">
                {fmtDate(plantedAt)}
                <span className="block text-[10px] text-gray-400">{plantedSource}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-gray-500 font-semibold">Ended</dt>
              <dd className="mt-0.5">{c.completedAt ? fmtDate(c.completedAt) : '—'}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-gray-500 font-semibold">Batch</dt>
              <dd className="mt-0.5">
                <Link
                  href={`/admin/cartridges/batch/${c.batch.id}`}
                  className="text-brand-600 hover:underline font-mono text-xs"
                >
                  {c.batch.code}
                </Link>
              </dd>
            </div>
          </dl>
        </CardBody>
      </Card>

      {!isCompleted && (
        <Card className="mb-4 border-blue-200 bg-blue-50">
          <CardBody>
            <div className="text-sm text-blue-800">
              Cycle is <b>{c.status}</b>. Lab notes are editable now — harvest weight,
              closing comment, and closing photo unlock after End-cycle.
            </div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody>
          <form action={updateExperimentJournal} className="space-y-4">
            <input type="hidden" name="cartridgeId" value={c.id} />

            <label className="block">
              <span className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">
                Notes (lab notebook)
              </span>
              <textarea
                name="experimentNotes"
                rows={6}
                defaultValue={c.experimentNotes ?? ''}
                placeholder="Starting conditions and running observations — seed weight, fertilizer use, glue concentration, anything worth recalling later. Editable from cycle start to the end."
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
              <span className="block text-xs text-gray-500 mt-1">
                Always editable, including during the active cycle.
              </span>
            </label>

            <label className="block max-w-xs">
              <span className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">
                Harvest weight (grams)
              </span>
              <input
                type="number"
                name="harvestGrams"
                step="0.1"
                min="0"
                defaultValue={c.harvestGrams ?? ''}
                disabled={!isCompleted}
                placeholder="e.g. 42.5"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 disabled:bg-gray-50 disabled:text-gray-500"
              />
              <span className="block text-xs text-gray-500 mt-1">Fractional grams allowed.</span>
            </label>

            {hasStoredPhoto && (
              <div>
                <span className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">
                  Current photo (stored copy)
                </span>
                <a
                  href={`/admin/experiments/${c.id}/photo`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/admin/experiments/${c.id}/photo`}
                    alt="closing"
                    className="max-h-72 rounded border border-gray-200"
                  />
                </a>
                <span className="block text-xs text-gray-500 mt-1">
                  {fmtBytes(storedPhotoBytes)} · permanent copy, served from CRM
                </span>
              </div>
            )}
            {!hasStoredPhoto && c.closingPhotoUrl && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                A URL is saved but no stored copy exists yet — the fitotech.lu
                original may already be gone (photos are deleted after 30 days).
                Re-saving below will attempt to fetch it again.
                <div className="mt-1 break-all font-mono text-[11px] opacity-80">
                  {c.closingPhotoUrl}
                </div>
              </div>
            )}

            <label className="block">
              <span className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">
                Closing photo URL
              </span>
              <input
                type="url"
                name="closingPhotoUrl"
                defaultValue={c.closingPhotoUrl ?? ''}
                disabled={!isCompleted}
                placeholder="https://fitotech.lu/photos/…"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 disabled:bg-gray-50 disabled:text-gray-500"
              />
              <span className="block text-xs text-gray-500 mt-1">
                Paste a fitotech.lu/photos/… URL — we&apos;ll fetch and store a
                permanent copy (fitotech deletes originals after 30 days).
              </span>
            </label>

            <div className="flex gap-3 pt-2">
              <Button type="submit" size="md">
                Save journal entry
              </Button>
              <Link href="/admin/experiments">
                <Button type="button" variant="secondary" size="md">
                  Cancel
                </Button>
              </Link>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
