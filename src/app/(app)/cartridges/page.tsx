import { Fragment } from 'react';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { SubmitButton } from '@/components/ui/SubmitButton';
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
              aria-current={view === t.key ? 'page' : undefined}
              className={cn(
                'inline-flex items-center min-h-11 px-4 text-sm font-medium border-b-2 whitespace-nowrap',
                'motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                view === t.key
                  ? 'border-brand-600 text-brand-700'
                  : 'border-transparent text-gray-600 hover:text-brand-700 hover:border-gray-300',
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
          aria-current={view === 'produce' ? 'page' : undefined}
          className={cn(
            'mb-2 inline-flex items-center gap-1.5 rounded-lg px-4 min-h-11 text-sm font-semibold shadow-sm whitespace-nowrap',
            'motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
            view === 'produce' ? 'bg-brand-800 text-white' : 'bg-brand-700 text-white hover:bg-brand-800',
          )}
        >
          <span className="text-base leading-none">+</span> Produce batch
        </Link>
      </div>

      {/* ── Active view ─────────────────────────────────────── */}
      {view === 'active' && (
        activeWithPhotos && activeWithPhotos.length > 0 ? (
          <CycleList rows={activeWithPhotos} kind="active" />
        ) : (
          <Card>
            <CardBody>
              <div className="text-gray-700 text-center py-8">
                <p>No active cycles.</p>
                <p className="mt-1 text-sm text-gray-500">
                  A cycle appears here as soon as FitoTech detects a cartridge in a slot.
                </p>
              </div>
            </CardBody>
          </Card>
        )
      )}

      {/* ── Inventory view ───────────────────────────────────── */}
      {view === 'inventory' && (
        batches && batches.length > 0 ? (
          <Card className="overflow-hidden">
            <div className="hidden md:block">
              <table className="w-full text-sm">
                <caption className="sr-only">Cartridge batches, newest first</caption>
                <thead className="bg-gray-50 text-left text-gray-600">
                  <tr>
                    <th scope="col" className="px-4 py-2 font-medium">Code</th>
                    <th scope="col" className="px-4 py-2 font-medium">Plant</th>
                    <th scope="col" className="px-4 py-2 font-medium text-right">Total</th>
                    <th scope="col" className="px-4 py-2 font-medium text-right">In stock</th>
                    <th scope="col" className="px-4 py-2 font-medium text-right">In use</th>
                    <th scope="col" className="px-4 py-2 font-medium text-right">Completed</th>
                    <th scope="col" className="hidden lg:table-cell px-4 py-2 font-medium">Produced</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {batches.map((b) => {
                    const c = (s: string) => b.cartridges.filter((x) => x.status === s).length;
                    return (
                      <tr key={b.id} className="hover:bg-gray-50 focus-within:bg-gray-50 align-top">
                        <td className="px-4 py-2.5 font-mono text-xs">
                          <Link
                            href={`/admin/cartridges/batch/${b.id}`}
                            className="rounded font-semibold text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                          >
                            {b.code}
                          </Link>
                          {b.printCount > 1 && (
                            <span className="ml-1.5 inline-block rounded bg-amber-100 text-amber-800 px-1.5 py-0.5 text-xs font-semibold align-middle">
                              ⚠ reprinted {b.printCount}×
                            </span>
                          )}
                          {b.notes && (
                            <span className="block font-sans text-xs text-gray-500 mt-0.5 whitespace-pre-line break-words max-w-[16rem]">{b.notes}</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5">{b.plantType.name}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{b.totalCount}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-blue-800">{c('STOCK')}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-emerald-800">{c('IN_USE')}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-gray-600">{c('COMPLETED')}</td>
                        <td className="hidden lg:table-cell px-4 py-2.5 text-gray-500 text-xs tabular-nums whitespace-nowrap">{fmtDate(b.producedAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="md:hidden divide-y divide-gray-100">
              {batches.map((b) => {
                const c = (s: string) => b.cartridges.filter((x) => x.status === s).length;
                return (
                  <li key={b.id}>
                    <Link
                      href={`/admin/cartridges/batch/${b.id}`}
                      className="block p-4 min-h-11 active:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-mono font-medium text-gray-900">{b.code}</span>
                        <span className="shrink-0 text-sm font-medium tabular-nums text-gray-900">
                          {b.totalCount} total
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-gray-500 tabular-nums">
                        {b.plantType.name} · {c('STOCK')} in stock · {c('IN_USE')} in use ·{' '}
                        {fmtDate(b.producedAt)}
                      </div>
                      {b.printCount > 1 && (
                        <div className="mt-1 text-xs font-semibold text-amber-800">
                          ⚠ reprinted {b.printCount}× — duplicate stickers may exist
                        </div>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        ) : (
          <Card>
            <CardBody>
              <div className="text-gray-700 text-center py-8">
                <p>No batches produced yet.</p>
                <p className="mt-1 text-sm text-gray-500">
                  Produce a batch to get a printable sheet of ArUco stickers.
                </p>
              </div>
            </CardBody>
          </Card>
        )
      )}

      {/* ── Completed view ───────────────────────────────────── */}
      {view === 'completed' && (
        completedWithPhotos && completedWithPhotos.length > 0 ? (
          <CycleList rows={completedWithPhotos} kind="completed" />
        ) : (
          <Card>
            <CardBody>
              <div className="text-gray-700 text-center py-8">
                <p>No completed cycles yet.</p>
                <p className="mt-1 text-sm text-gray-500">
                  A cycle lands here when the device reports it finished.
                </p>
              </div>
            </CardBody>
          </Card>
        )
      )}

      {/* ── Produce view — open to admin + manager ───────────── */}
      {view === 'produce' && plantTypes && (
        <Card>
          <CardBody>
            <h2 className="font-display font-semibold text-lg mb-3">Produce new batch</h2>
            <form action={produceBatch} className="grid sm:grid-cols-[1fr_120px_auto] gap-3 sm:gap-4 items-end">
              <div>
                <Label htmlFor="plantTypeId">Plant type</Label>
                <Select id="plantTypeId" name="plantTypeId" required defaultValue="">
                  <option value="">— Select —</option>
                  {plantTypes.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.category.toLowerCase()})</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="count">Count</Label>
                <Input
                  id="count"
                  name="count"
                  type="number"
                  inputMode="numeric"
                  step="1"
                  min="1"
                  max="256"
                  defaultValue="1"
                  required
                  className="tabular-nums"
                />
              </div>
              <SubmitButton pendingLabel="Producing…">Produce + PDF</SubmitButton>
              <div className="sm:col-span-3">
                <Label htmlFor="batchNotes">Notes (optional)</Label>
                <Input id="batchNotes" name="notes" type="text" placeholder="Seed lot, supplier, etc." />
              </div>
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

// ─────────────────────────────────────────────────────────────────────────────
// The §5 dual pattern for the Active and Completed cycle lists.
//
// This is the surface used standing in the growing room on a 390 px screen, so
// the old eight-column table (a 26 rem notes column, a photo cell, ~1100 px of
// minimum width inside an overflow-x-auto) is the desktop half only. Below
// `md:` the same rows render as cards: device · slot and plant bold, the day
// count as the one big number, planted date as context, and harvest grams and
// notes as full-width labelled fields — no sideways scrolling to reach the
// field you came to type into, and no row identity scrolled off the left edge.
// ─────────────────────────────────────────────────────────────────────────────
type CycleRow = {
  id: string;
  firstSeenAt: Date | null;
  firstSeenDeviceName: string | null;
  firstSeenDeviceId: number | null;
  firstSeenSlot: number | null;
  completedAt?: Date | null;
  experimentNotes: string | null;
  harvestGrams: number | null;
  plantType: { name: string };
  batch: { code: string; producedAt: Date; notes: string | null };
  photos: CyclePhoto[];
};

function CycleList({ rows, kind }: { rows: CycleRow[]; kind: 'active' | 'completed' }) {
  const isActive = kind === 'active';

  const describe = (c: CycleRow) => {
    const plantedAt = c.firstSeenAt ?? c.batch.producedAt;
    return {
      plantedAt,
      plantedSource: c.firstSeenAt ? 'first seen' : 'produced',
      dayN: plantedAt
        ? Math.floor(
            ((isActive ? Date.now() : (c.completedAt ?? new Date()).getTime()) -
              plantedAt.getTime()) /
              86400000,
          ) + 1
        : null,
      deviceLabel:
        c.firstSeenDeviceName ?? (c.firstSeenDeviceId != null ? `#${c.firstSeenDeviceId}` : '—'),
    };
  };

  return (
    <Card className="overflow-hidden">
      {/* Desktop: table. Six columns at md:, the photo as a seventh at lg:. */}
      <div className="hidden md:block">
        <table className="w-full text-sm">
          <caption className="sr-only">
            {isActive ? 'Running cycles, grouped by device' : 'Completed cycles, newest first'}
          </caption>
          <thead className="bg-gray-50 text-left text-gray-600">
            <tr>
              <th scope="col" className="px-4 py-2 font-medium">Device · slot</th>
              <th scope="col" className="px-4 py-2 font-medium">Batch</th>
              <th scope="col" className="px-4 py-2 font-medium">Plant</th>
              <th scope="col" className="px-4 py-2 font-medium">Planted</th>
              <th scope="col" className="px-4 py-2 font-medium text-right">
                {isActive ? 'Day' : 'Ended'}
              </th>
              <th scope="col" className="px-4 py-2 font-medium">Harvest</th>
              <th scope="col" className="hidden lg:table-cell px-4 py-2 font-medium">Photo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((c) => {
              const { plantedAt, plantedSource, dayN, deviceLabel } = describe(c);
              return (
                <Fragment key={c.id}>
                  <tr className="hover:bg-gray-50 focus-within:bg-gray-50 align-top">
                    <td className="px-4 py-2.5 text-gray-900 font-medium whitespace-nowrap">
                      {deviceLabel}
                      {c.firstSeenSlot != null && (
                        <span className="block text-sm font-normal text-gray-500 tabular-nums">
                          Slot {c.firstSeenSlot}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-gray-700">
                      {c.batch.code}
                      {c.batch.notes && (
                        <span className="block font-sans text-xs text-gray-500 mt-0.5 whitespace-pre-line break-words max-w-[14rem]">
                          {c.batch.notes}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-gray-900">{c.plantType.name}</td>
                    <td className="px-4 py-2.5 text-gray-700 text-xs whitespace-nowrap tabular-nums">
                      {fmtDate(plantedAt)}
                      <span className="block text-xs text-gray-500">{plantedSource}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right text-gray-900 font-semibold tabular-nums whitespace-nowrap">
                      {isActive
                        ? dayN ?? '—'
                        : c.completedAt
                        ? fmtDate(c.completedAt)
                        : '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <HarvestCell cartridgeId={c.id} initial={c.harvestGrams} />
                    </td>
                    <td className="hidden lg:table-cell px-4 py-2.5">
                      <PhotoCell photos={c.photos} label={`${deviceLabel} · ${c.plantType.name}`} />
                    </td>
                  </tr>
                  {/* Notes are a panel, not a column (§5): their own full-width row. */}
                  <tr className="hover:bg-gray-50">
                    <td colSpan={7} className="px-4 pb-3 pt-0">
                      <NotesCell
                        cartridgeId={c.id}
                        initial={c.experimentNotes}
                        label={`Notes for ${deviceLabel} · ${c.plantType.name}`}
                      />
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile: one card per cycle. */}
      <ul className="md:hidden divide-y divide-gray-100">
        {rows.map((c) => {
          const { plantedAt, plantedSource, dayN, deviceLabel } = describe(c);
          return (
            <li key={c.id} className="p-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium text-gray-900">
                  {deviceLabel}
                  {c.firstSeenSlot != null && (
                    <span className="text-gray-700"> · slot {c.firstSeenSlot}</span>
                  )}
                  <span className="block text-sm text-gray-700">{c.plantType.name}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-2xl font-bold leading-none tabular-nums text-gray-900">
                    {isActive ? dayN ?? '—' : c.completedAt ? fmtDate(c.completedAt) : '—'}
                  </span>
                  <span className="block text-xs text-gray-500">{isActive ? 'day' : 'ended'}</span>
                </span>
              </div>
              <div className="mt-1 text-xs text-gray-500 tabular-nums">
                Planted {fmtDate(plantedAt)} ({plantedSource}) · {c.batch.code}
              </div>

              <div className="mt-3 space-y-3">
                <HarvestCell cartridgeId={c.id} initial={c.harvestGrams} showLabel />
                <NotesCell cartridgeId={c.id} initial={c.experimentNotes} showLabel />
                {c.photos.length > 0 && (
                  <div>
                    <span className="block text-sm font-medium text-neutral-700 mb-1.5">Photo</span>
                    <PhotoCell photos={c.photos} label={`${deviceLabel} · ${c.plantType.name}`} />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
