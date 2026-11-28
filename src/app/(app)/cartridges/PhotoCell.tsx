'use client';

import { useEffect, useState, useCallback, useTransition } from 'react';
import type { CyclePhoto } from '@/lib/fitotech-api';
import { deleteCyclePhoto } from '../admin/cartridges/actions';

// Thumbnail of the latest cycle photo. Click opens a fullscreen-ish modal
// with all photos and arrow navigation. The photos list is server-fetched
// from M60 (see fitotech-api.ts) and passed in as a prop — no client-side
// network call during render.
export function PhotoCell({ photos: initial, label }: { photos: CyclePhoto[]; label: string }) {
  // Local state so deletes from the modal immediately reflect in the cell
  // (the parent table is server-rendered; revalidatePath updates it on next
  // load, but the modal needs to react now).
  const [photos, setPhotos] = useState<CyclePhoto[]>(initial);
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);

  if (!photos.length) {
    return <span className="text-gray-300">—</span>;
  }
  const latest = photos[0]; // server orders ts DESC

  return (
    <>
      <button
        type="button"
        onClick={() => { setIdx(0); setOpen(true); }}
        className="block rounded border border-gray-200 hover:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-300"
        title={`${photos.length} photo${photos.length === 1 ? '' : 's'} this cycle · click to browse`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={latest.url}
          alt={label}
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

  const handleDelete = () => {
    if (busy) return;
    if (!confirm('Удалить эту фотку безвозвратно?')) return;
    setBusy(true);
    const eventId = p.event_id;
    startTransition(async () => {
      try {
        await deleteCyclePhoto(eventId);
        onDelete(eventId);
        // The effect above will close or shift index after photos prop updates.
      } catch (e) {
        alert(e instanceof Error ? e.message : 'Delete failed');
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
        onClick={(e) => e.stopPropagation()}
        className="relative max-w-5xl w-full max-h-[90vh] flex flex-col items-center"
      >
        <div className="flex items-center justify-between w-full mb-2 text-white text-sm">
          <span>
            <b>{label}</b> · {idx + 1} / {total}
            <span className="ml-3 text-gray-300">{formatTs(p.ts)}</span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDelete}
              disabled={busy}
              className="rounded-full bg-rose-600/80 hover:bg-rose-600 disabled:opacity-60 px-3 h-8 text-xs font-semibold"
              title="Удалить эту фотку"
            >
              {busy ? 'Удаляю…' : '🗑 Удалить'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-white/10 hover:bg-white/20 w-8 h-8 flex items-center justify-center"
              aria-label="Close"
            >
              ✕
            </button>
          </div>
        </div>
        <div className="relative flex-1 flex items-center justify-center w-full overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={p.url}
            alt={`${label} photo ${idx + 1}`}
            className="max-h-[75vh] max-w-full object-contain rounded shadow-2xl"
          />
          {total > 1 && (
            <>
              <button
                type="button"
                onClick={prev}
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 hover:bg-white/25 text-white w-10 h-10 flex items-center justify-center"
                aria-label="Previous"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={next}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 hover:bg-white/25 text-white w-10 h-10 flex items-center justify-center"
                aria-label="Next"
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
                className={
                  'shrink-0 rounded overflow-hidden border-2 ' +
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

function formatTs(ts: string): string {
  // ts is sqlite "YYYY-MM-DD HH:MM:SS" (UTC). Format as local short for display.
  const iso = ts.replace(' ', 'T') + 'Z';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return ts;
  return d.toLocaleString();
}
