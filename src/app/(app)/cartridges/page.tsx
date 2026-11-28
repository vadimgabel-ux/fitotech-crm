import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { fmtDate } from '@/lib/date';
import { produceBatch } from '../admin/cartridges/actions';
import { cn } from '@/lib/cn';
import { fetchCyclePhotos, type CyclePhoto } from '@/lib/fitotech-api';
import { NotesCell } from './NotesCell';
import { PhotoCell } from './PhotoCell';
import { HarvestCell } from './HarvestCell';

export const dynamic = 'force-dynamic';

// One hub for two perspectives on the same Cartridge entity:
//   • Active     — IN_USE rows (running experiments, operator notes)
//   • Inventory  — batches with STOCK / SOLD / EXPIRED / RECALLED counts
//   • Completed  — closed cycles with harvest weight + closing photo
//   • Produce    — admin-only batch creation form
// Previously these lived as separate /admin/cartridges and /admin/experiments
// pages; the merge cuts context-switching since they're the same underlying
// rows viewed by lifecycle stage.

type View = 'active' | 'inventory' | 'completed' | 'produce';

export default async function CartridgesHubPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const user = await requireUser();
  const isAdmin = user.role === 'ADMIN';
  const params = await searchParams;
  const rawView = (params.view || 'active').toLowerCase();
  // Default to 'active' — the daily-use surface. Produce is open to both
  // admins and managers (any logged-in CRM user can produce a batch).
  const view: View =
    rawView === 'inventory' ? 'inventory'
    : rawView === 'completed' ? 'completed'
    : rawView === 'produce' ? 'produce'
    : 'active';

  // Always fetch the status snapshot — same row regardless of view.
  const statusCounts = await prisma.cartridge.groupBy({
    by: ['status'],
    _count: { _all: true },
  });
  const statusTotal = (s: string) => statusCounts.find((g) => g.status === s)?._count._all ?? 0;

  // Conditionally fetch view-specific data so we don't pay for what we don't render.
  const [activeRows, completedRows, batches, plantTypes] = await Promise.all([
    view === 'active'
      ? prisma.cartridge.findMany({
          where: { status: 'IN_USE' },
          // Primary: device name (M60-1, M60-2, … Cloud#9-1, …) so all
          // cartridges of a single unit group together. Secondary: slot 0
          // before slot 1. Fallback: firstSeenAt to keep order stable.
          orderBy: [
            { firstSeenDeviceName: 'asc' },
            { firstSeenSlot: 'asc' },
            { firstSeenAt: 'asc' },
          ],
          select: {
            id: true, arucoIdL: true, arucoIdR: true,
            firstSeenAt: true, firstSeenDeviceName: true, firstSeenDeviceId: true, firstSeenSlot: true,
            experimentNotes: true, harvestGrams: true,
            plantType: { select: { name: true } },
            batch: { select: { code: true, producedAt: true, notes: true } },
          },
        })
      : Promise.resolve(null),
    view === 'completed'
      ? prisma.cartridge.findMany({
          where: { status: 'COMPLETED' },
          // Same grouping-by-device as Active. Within a device — most-recent
          // completion first (harvest-just-finished at top of that group).
          orderBy: [
            { firstSeenDeviceName: 'asc' },
            { firstSeenSlot: 'asc' },
            { completedAt: 'desc' },
          ],
          select: {
            id: true, arucoIdL: true, arucoIdR: true,
            firstSeenAt: true, firstSeenDeviceName: true, firstSeenDeviceId: true, firstSeenSlot: true,
            completedAt: true,
            experimentNotes: true, harvestGrams: true,
            plantType: { select: { name: true } },
            batch: { select: { code: true, producedAt: true, notes: true } },
          },
        })
      : Promise.resolve(null),
    view === 'inventory'
      ? prisma.cartridgeBatch.findMany({
          orderBy: { producedAt: 'desc' },
          take: 50,
          include: {
            plantType: { select: { name: true } },
            cartridges: { select: { status: true } },
          },
        })
      : Promise.resolve(null),
    view === 'produce'
      ? prisma.plantType.findMany({
          where: { active: true },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, category: true },
        })
      : Promise.resolve(null),
  ]);

  // Fetch cycle photos from M60 in parallel — one request per row. The M60
  // /api/cartridge-photos endpoint filters by (device, slot, crop) + ts
  // window so each row only gets photos whose AI-tagged crop in this slot
  // actually matches — no leaks from the next cartridge's detection photo.
  type RowMin = {
    firstSeenDeviceId: number | null;
    firstSeenAt: Date | null;
    firstSeenSlot: number | null;
    plantType: { name: string };
  };
  type WithPhotos<T> = T & { photos: CyclePhoto[] };
  async function attachPhotos<T extends RowMin>(
    rows: T[],
    untilFor: (r: T) => Date | null,
  ): Promise<WithPhotos<T>[]> {
    return Promise.all(
      rows.map(async (r) => {
        const photos = r.firstSeenDeviceId != null && r.firstSeenAt
          ? await fetchCyclePhotos(
              r.firstSeenDeviceId,
              r.firstSeenAt,
              untilFor(r),
              r.firstSeenSlot,
              r.plantType.name,
            )
          : [];
        return { ...r, photos };
      }),
    );
  }
  // Subtract a 60-second buffer from completedAt — the ArUco detection
  // photo (the one that *triggered* the cycle swap) has ts ~2 seconds before
  // M60 reported cycle_completed to CRM, so a strict ts <= completedAt lets
  // it leak into the prior cartridge's gallery. The crop filter only helps
  // when the new cartridge has a different plant type; for same-crop swaps
  // (e.g. Radis Green → Radis Green) only this time buffer catches it.
  const COMPLETED_BUFFER_MS = 60_000;
  const activeWithPhotos    = activeRows    ? await attachPhotos(activeRows,    () => null) : null;
  const completedWithPhotos = completedRows
    ? await attachPhotos(completedRows, (r) =>
        r.completedAt ? new Date(r.completedAt.getTime() - COMPLETED_BUFFER_MS) : null,
      )
    : null;

  const tabs: Array<{ key: View; label: string; count?: number }> = [
    { key: 'active', label: 'Active', count: statusTotal('IN_USE') },
    { key: 'inventory', label: 'Inventory' },
    { key: 'completed', label: 'Completed', count: statusTotal('COMPLETED') },
  ];
  // Produce lives outside the tab strip — it's a primary action, not a view
  // peer. Available to both admins and managers.

  return (
    <div>
      <PageHeader
        title="Cartridges"
        subtitle="Inventory · running experiments · completed journal"
        accent
      />

      {/* Status snapshot — same across all tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 mb-5">
        {[
          { label: 'Stock', val: statusTotal('STOCK'), tone: 'bg-blue-50 text-blue-700' },
          { label: 'Sold', val: statusTotal('SOLD'), tone: 'bg-amber-50 text-amber-700' },
          { label: 'In use', val: statusTotal('IN_USE'), tone: 'bg-emerald-50 text-emerald-700' },
          { label: 'Completed', val: statusTotal('COMPLETED'), tone: 'bg-gray-50 text-gray-700' },
          { label: 'Expired', val: statusTotal('EXPIRED'), tone: 'bg-orange-50 text-orange-700' },
          { label: 'Recalled', val: statusTotal('RECALLED'), tone: 'bg-rose-50 text-rose-700' },
        ].map((s) => (
          <div key={s.label} className={`rounded-xl p-3 ${s.tone}`}>
            <div className="text-xs uppercase tracking-wide font-semibold opacity-70">{s.label}</div>
            <div className="text-2xl font-display font-bold mt-1">{s.val}</div>
          </div>
        ))}
      </div>

      {/* Tab nav + Produce action — server-rendered links, no client JS.
          Tabs are passive view-switchers on the left; Produce is a primary
          CTA button on the right, visually separated. */}
      <div className="flex items-end gap-3 mb-5 border-b border-gray-200">
        <div className="flex gap-1 overflow-x-auto flex-1 -mb-px">
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={`/cartridges?view=${t.key}`}
              className={cn(
                'px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap',
                view === t.key
                  ? 'border-brand-600 text-brand-700'
                  : 'border-transparent text-gray-600 hover:text-brand-600 hover:border-gray-300',
              )}
            >
              {t.label}
              {t.count != null && (
                <span className={cn(
                  'ml-2 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-xs font-semibold',
                  view === t.key ? 'bg-brand-100 text-brand-700' : 'bg-gray-100 text-gray-600',
                )}>
                  {t.count}
                </span>
              )}
            </Link>
          ))}
        </div>
        <Link
          href="/cartridges?view=produce"
          className={cn(
            'mb-2 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold shadow-sm transition-colors whitespace-nowrap',
            view === 'produce'
              ? 'bg-brand-700 text-white'
              : 'bg-brand-600 text-white hover:bg-brand-700',
          )}
        >
          <span className="text-base leading-none">+</span> Produce batch
        </Link>
      </div>

      {/* ── Active view ─────────────────────────────────────── */}
      {view === 'active' && (
        activeWithPhotos && activeWithPhotos.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200 text-left text-gray-600">
                <tr>
                  <th className="py-2 pr-3">Device</th>
                  <th className="py-2 pr-3">Batch</th>
                  <th className="py-2 pr-3">Plant</th>
                  <th className="py-2 pr-3">Planted</th>
                  <th className="py-2 pr-3">Day</th>
                  <th className="py-2 pr-3">Harvest</th>
                  <th className="py-2 pr-3">Photo</th>
                  <th className="py-2 pr-3 w-[26rem]">Notes</th>
                </tr>
              </thead>
              <tbody>
                {activeWithPhotos.map((c) => {
                  const plantedAt = c.firstSeenAt ?? c.batch.producedAt;
                  const plantedSource = c.firstSeenAt ? 'seen' : 'produced';
                  const dayN = plantedAt
                    ? Math.floor((Date.now() - plantedAt.getTime()) / 86400000) + 1
                    : null;
                  const deviceLabel = c.firstSeenDeviceName
                    ?? (c.firstSeenDeviceId != null ? `#${c.firstSeenDeviceId}` : '—');
                  return (
                    <tr key={c.id} className="border-b border-gray-100 hover:bg-gray-50 align-top">
                      <td className="py-2 pr-3 text-gray-800 font-medium">
                        {deviceLabel}
                        {c.firstSeenSlot != null && (
                          <span className="block text-[10px] text-gray-400 uppercase">slot {c.firstSeenSlot}</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 font-mono text-xs text-gray-700">
                        {c.batch.code}
                        {c.batch.notes && (
                          <span className="block font-sans text-[11px] text-gray-500 mt-0.5 whitespace-pre-line break-words max-w-[14rem]">{c.batch.notes}</span>
                        )}
                      </td>
                      <td className="py-2 pr-3">{c.plantType.name}</td>
                      <td className="py-2 pr-3 text-gray-600 text-xs">
                        {fmtDate(plantedAt)}
                        <span className="block text-[10px] text-gray-400 uppercase">{plantedSource}</span>
                      </td>
                      <td className="py-2 pr-3 text-gray-800 font-semibold">{dayN ?? '—'}</td>
                      <td className="py-2 pr-3 align-top">
                        <HarvestCell cartridgeId={c.id} initial={c.harvestGrams} />
                      </td>
                      <td className="py-2 pr-3">
                        <PhotoCell photos={c.photos} label={`${deviceLabel} · ${c.plantType.name}`} />
                      </td>
                      <td className="py-2 pr-3 align-top">
                        <NotesCell cartridgeId={c.id} initial={c.experimentNotes} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Card>
            <CardBody>
              <div className="text-gray-500 text-center py-8">
                No active cycles. New ones appear here when FitoTech detects a cartridge in a slot.
              </div>
            </CardBody>
          </Card>
        )
      )}

      {/* ── Inventory view ───────────────────────────────────── */}
      {view === 'inventory' && (
        batches && batches.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200 text-left text-gray-600">
                <tr>
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Plant</th>
                  <th className="py-2 pr-3">Total</th>
                  <th className="py-2 pr-3">Stock</th>
                  <th className="py-2 pr-3">In use</th>
                  <th className="py-2 pr-3">Done</th>
                  <th className="py-2 pr-3">Produced</th>
                  <th className="py-2 pr-3"></th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => {
                  const c = (s: string) => b.cartridges.filter((x) => x.status === s).length;
                  return (
                    <tr key={b.id} className="border-b border-gray-100 hover:bg-gray-50 align-top">
                      <td className="py-2 pr-3 font-mono text-xs">
                        {b.code}
                        {b.printCount > 1 && (
                          <span
                            title={`Reprinted ${b.printCount}× — duplicate physical stickers may exist`}
                            className="ml-1.5 inline-block rounded bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[10px] font-semibold align-middle"
                          >
                            ⚠ {b.printCount}×
                          </span>
                        )}
                        {b.notes && (
                          <span className="block font-sans text-[11px] text-gray-500 mt-0.5 whitespace-pre-line break-words max-w-[16rem]">{b.notes}</span>
                        )}
                      </td>
                      <td className="py-2 pr-3">{b.plantType.name}</td>
                      <td className="py-2 pr-3">{b.totalCount}</td>
                      <td className="py-2 pr-3 text-blue-700">{c('STOCK')}</td>
                      <td className="py-2 pr-3 text-emerald-700">{c('IN_USE')}</td>
                      <td className="py-2 pr-3 text-gray-500">{c('COMPLETED')}</td>
                      <td className="py-2 pr-3 text-gray-500 text-xs">{fmtDate(b.producedAt)}</td>
                      <td className="py-2 pr-3">
                        <Link href={`/admin/cartridges/batch/${b.id}`} className="text-brand-600 hover:underline">
                          Open →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Card>
            <CardBody>
              <div className="text-gray-500 text-center py-8">No batches produced yet.</div>
            </CardBody>
          </Card>
        )
      )}

      {/* ── Completed view ───────────────────────────────────── */}
      {view === 'completed' && (
        completedWithPhotos && completedWithPhotos.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200 text-left text-gray-600">
                <tr>
                  <th className="py-2 pr-3">Device</th>
                  <th className="py-2 pr-3">Batch</th>
                  <th className="py-2 pr-3">Plant</th>
                  <th className="py-2 pr-3">Planted</th>
                  <th className="py-2 pr-3">Ended</th>
                  <th className="py-2 pr-3">Harvest</th>
                  <th className="py-2 pr-3">Photo</th>
                  <th className="py-2 pr-3 w-[26rem]">Notes</th>
                </tr>
              </thead>
              <tbody>
                {completedWithPhotos.map((c) => {
                  const plantedAt = c.firstSeenAt ?? c.batch.producedAt;
                  const plantedSource = c.firstSeenAt ? 'seen' : 'produced';
                  const deviceLabel = c.firstSeenDeviceName
                    ?? (c.firstSeenDeviceId != null ? `#${c.firstSeenDeviceId}` : '—');
                  return (
                    <tr key={c.id} className="border-b border-gray-100 hover:bg-gray-50 align-top">
                      <td className="py-2 pr-3 text-gray-800">
                        {deviceLabel}
                        {c.firstSeenSlot != null && (
                          <span className="block text-[10px] text-gray-400 uppercase">slot {c.firstSeenSlot}</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 font-mono text-xs text-gray-700">
                        {c.batch.code}
                        {c.batch.notes && (
                          <span className="block font-sans text-[11px] text-gray-500 mt-0.5 whitespace-pre-line break-words max-w-[14rem]">{c.batch.notes}</span>
                        )}
                      </td>
                      <td className="py-2 pr-3">{c.plantType.name}</td>
                      <td className="py-2 pr-3 text-gray-600 text-xs">
                        {fmtDate(plantedAt)}
                        <span className="block text-[10px] text-gray-400 uppercase">{plantedSource}</span>
                      </td>
                      <td className="py-2 pr-3 text-gray-600 text-xs">
                        {c.completedAt ? fmtDate(c.completedAt) : '—'}
                      </td>
                      <td className="py-2 pr-3 align-top">
                        <HarvestCell cartridgeId={c.id} initial={c.harvestGrams} />
                      </td>
                      <td className="py-2 pr-3">
                        <PhotoCell photos={c.photos} label={`${deviceLabel} · ${c.plantType.name}`} />
                      </td>
                      <td className="py-2 pr-3 align-top">
                        <NotesCell cartridgeId={c.id} initial={c.experimentNotes} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Card>
            <CardBody>
              <div className="text-gray-500 text-center py-8">No completed cycles yet.</div>
            </CardBody>
          </Card>
        )
      )}

      {/* ── Produce view — open to admin + manager ───────────── */}
      {view === 'produce' && plantTypes && (
        <Card>
          <CardBody>
            <div className="font-display font-semibold text-lg mb-3">Produce new batch</div>
            <form action={produceBatch} className="grid sm:grid-cols-[1fr_120px_auto] gap-3 items-end">
              <label className="block">
                <span className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">Plant type</span>
                <select name="plantTypeId" required className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500">
                  <option value="">— Select —</option>
                  {plantTypes.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.category.toLowerCase()})</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">Count</span>
                <input name="count" type="number" min="1" max="256" defaultValue="2" required className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
              </label>
              <Button type="submit" size="md">Produce + PDF</Button>
              <label className="block sm:col-span-3">
                <span className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">Notes (optional)</span>
                <input name="notes" type="text" placeholder="seed lot, supplier, etc." className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
              </label>
            </form>
            <p className="text-xs text-gray-500 mt-2">
              After producing, you'll be redirected to the batch page for a printable A4 sheet of 32 ArUco stickers (3×3 cm each).
            </p>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
