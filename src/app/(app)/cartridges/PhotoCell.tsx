'use client';

import { useEffect, useState, useCallback, useTransition } from 'react';
import type { CyclePhoto } from '@/lib/fitotech-api';
import { fmtDateTimeLux } from '@/lib/date';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { deleteCyclePhoto } from '../admin/cartridges/actions';

// Thumbnail of the latest cycle photo. Click opens a fullscreen-ish modal
// with all photos and arrow navigation. The photos list is server-fetched
// from M60 (see fitotech-api.ts) and passed in as a prop — no client-side
// network call during render.
export function PhotoCell({
  photos: initial,
  label,
}: {
  photos: CyclePhoto[];
  label: string;
}) {
  // Local state so deletes from the modal immediately reflect in the cell
  // (the parent table is server-rendered; revalidatePath updates it on next
  // load, but the modal needs to react now).
  const [photos, setPhotos] = useState<CyclePhoto[]>(initial);
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);

  if (!photos.length) {
    return <span className="text-xs text-gray-500">No photo</span>;
  }
  const latest = photos[0]; // server orders ts DESC

  return (
    <>
      <button
        type="button"
        onClick={() => { setIdx(0); setOpen(true); }}
        className="block rounded-lg border border-gray-300 p-0.5 hover:border-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        aria-label={`Browse ${photos.length} photo${photos.length === 1 ? '' : 's'} of ${label}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={latest.url}
          alt={`Latest photo of ${label}`}
          width={56}
          height={56}
          className="h-14 w-14 object-cover rounded"
        />
      </button>
      {open && (
        <PhotoGalleryModal
          photos={photos}
          startIdx={idx}
          label={label}
          onClose={() => setOpen(false)}
          onDelete={(eventId) => {
            setPhotos((cur) => cur.filter((p) => p.event_id !== eventId));
          }}
        />
      )}
    </>
  );
}

function PhotoGalleryModal({
  photos,
  startIdx,
  label,
  onClose,
  onDelete,
}: {
  photos: CyclePhoto[];
  startIdx: number;
  label: string;
  onClose: () => void;
  onDelete: (eventId: number) => void;
}) {
  const [idx, setIdx] = useState(startIdx);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const total = photos.length;

  const prev = useCallback(() => setIdx((i) => (i - 1 + total) % total), [total]);
  const next = useCallback(() => setIdx((i) => (i + 1) % total), [total]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prev, next, onClose]);

  // If parent's onDelete removed all photos, bail out so we don't render a
  // stale frame against an empty array.
  useEffect(() => {
    if (total === 0) onClose();
    else if (idx >= total) setIdx(total - 1);
  }, [total, idx, onClose]);

  if (total === 0) return null;
  const p = photos[idx];

  const runDelete = () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const eventId = p.event_id;
    startTransition(async () => {
      try {
        await deleteCyclePhoto(eventId);
        onDelete(eventId);
        // The effect above will close or shift index after photos prop updates.
      } catch (e) {
        setError(
          e instanceof Error
            ? e.message
            : 'Could not delete the photo. Check your connection and try again.',
        );
      } finally {
        setBusy(false);
      }
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Photos of ${label}`}
        onClick={(e) => e.stopPropagation()}
        className="relative max-w-5xl w-full max-h-[90vh] flex flex-col items-center"
      >
        <div className="flex items-center justify-between w-full mb-2 text-white text-sm gap-3">
          <span>
            <b>{label}</b> · <span className="tabular-nums">{idx + 1} / {total}</span>
            <span className="ml-3 text-gray-200 tabular-nums">{formatTs(p.ts)}</span>
          </span>
          <div className="flex items-center gap-2">
            <DeletePhotoButton
              label={label}
              takenAt={formatTs(p.ts)}
              busy={busy}
              error={error}
              onConfirm={runDelete}
            />
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-white/10 hover:bg-white/25 min-w-11 min-h-11 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              aria-label="Close photo viewer"
            >
              <svg viewBox="0 0 20 20" aria-hidden="true" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className="w-full mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}
        <div className="relative flex-1 flex items-center justify-center w-full overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={p.url}
            alt={`${label}, photo ${idx + 1} of ${total}, taken ${formatTs(p.ts)}`}
            className="max-h-[75vh] max-w-full object-contain rounded shadow-2xl"
          />
          {total > 1 && (
            <>
              <button
                type="button"
                onClick={prev}
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 hover:bg-white/25 text-white min-w-11 min-h-11 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label="Previous photo"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={next}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 hover:bg-white/25 text-white min-w-11 min-h-11 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label="Next photo"
              >
                ›
              </button>
            </>
          )}
        </div>
        {total > 1 && (
          <div className="w-full mt-3 flex gap-2 overflow-x-auto pb-2">
            {photos.map((thumb, i) => (
              <button
                type="button"
                key={thumb.event_id}
                onClick={() => setIdx(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === idx ? 'true' : undefined}
                className={
                  'shrink-0 rounded overflow-hidden border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ' +
                  (i === idx ? 'border-brand-400' : 'border-transparent opacity-70 hover:opacity-100')
                }
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumb.url} alt="" className="h-14 w-14 object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Deleting a photo removes it from the M60 device for good, so it goes through
// the app's one ConfirmDialog, not a native confirm() in Russian.
function DeletePhotoButton({
  label,
  takenAt,
  busy,
  error,
  onConfirm,
}: {
  label: string;
  takenAt: string;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={busy}
        className="rounded-full bg-rose-700 hover:bg-rose-800 disabled:opacity-60 px-4 min-h-11 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        {busy ? 'Deleting…' : 'Delete photo'}
      </button>
      <ConfirmDialog
        open={open}
        title="Delete this photo?"
        consequence={
          <>
            This deletes the photo of <strong className="font-semibold">{label}</strong> taken{' '}
            <strong className="font-semibold tabular-nums">{takenAt}</strong> from the M60 device.{' '}
            <strong className="font-semibold">This cannot be undone.</strong> The other photos of this
            cycle are untouched.
          </>
        }
        confirmLabel="Delete photo"
        cancelLabel="Keep the photo"
        pending={busy}
        pendingLabel="Deleting…"
        error={error}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          onConfirm();
        }}
      />
    </>
  );
}

function formatTs(ts: string): string {
  // ts is sqlite "YYYY-MM-DD HH:MM:SS" (UTC) — render it on the Luxembourg
  // clock the photo was actually taken by, never in the viewer's or the
  // server's zone.
  const iso = ts.replace(' ', 'T') + 'Z';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return ts;
  return fmtDateTimeLux(d);
}
