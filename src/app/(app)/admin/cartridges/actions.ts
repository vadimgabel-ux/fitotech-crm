'use server';

// Server actions invoked from the admin UI form. Calls the same allocation
// logic as the bearer endpoint, but uses the logged-in user's id.

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireUser, requireAdmin } from '@/lib/session';
import { allocateArucoPairs, allocateCartridgeCodes, nextBatchCode, EXPIRY_DAYS } from '@/lib/external-auth';

export async function produceBatch(formData: FormData) {
  // Open to any logged-in CRM user (admin + manager). Destructive batch
  // operations (recall, delete) stay admin-only — those are below.
  const user = await requireUser();

  const plantTypeId = String(formData.get('plantTypeId') || '');
  const count = parseInt(String(formData.get('count') || '0'), 10);
  const notes = String(formData.get('notes') || '').trim() || null;

  if (!plantTypeId) throw new Error('Plant type required');
  if (!count || count < 1 || count > 256) throw new Error('Count must be 1..256');

  const plantType = await prisma.plantType.findUnique({ where: { id: plantTypeId } });
  if (!plantType) throw new Error('Plant type not found');

  const pairs = await allocateArucoPairs(prisma, count);
  // 2026-09-02: откат к ArUco по решению пользователя — Code128/QR штрихи
  // не читаются в реальной сцене M60 (стикер занимает <10% ширины кадра,
  // модули 1-2 px). ArUco лучше — маркеры визуально крупнее относительно
  // размера стикера. Оставляем поле Cartridge.code в schema для истории
  // и для существующих Code128-картриджей, но новые в produce больше не
  // получают code — PDF-роут падает на ArUco-ветку через `if (c.code)`.
  const code = await nextBatchCode(prisma);
  const expiresAt = new Date(Date.now() + EXPIRY_DAYS * 24 * 3600 * 1000);

  const batch = await prisma.$transaction(async (tx) => {
    const b = await tx.cartridgeBatch.create({
      data: { code, plantTypeId, totalCount: count, notes, createdById: user.id },
    });
    await tx.cartridge.createMany({
      data: pairs.map((p) => ({
        arucoIdL: p.arucoIdL,
        arucoIdR: p.arucoIdR,
        batchId: b.id,
        plantTypeId,
        status: 'STOCK' as const,
        expiresAt,
      })),
    });
    return b;
  });

  revalidatePath('/admin/cartridges');
  redirect(`/admin/cartridges/batch/${batch.id}`);
}

export async function recallBatch(batchId: string) {
  await requireAdmin();
  // RECALL stops circulation but keeps cartridge records for audit.
  // Affects STOCK and SOLD (not yet IN_USE) — for production use cases
  // like "seed lot turned out bad, pull what's not yet installed".
  const r = await prisma.cartridge.updateMany({
    where: { batchId, status: { in: ['STOCK', 'SOLD'] } },
    data: { status: 'RECALLED' },
  });
  revalidatePath(`/admin/cartridges/batch/${batchId}`);
  revalidatePath('/admin/cartridges');
  return { recalled: r.count };
}

// HARD DELETE of the batch + all its cartridges.
// Only allowed if NO cartridge is or was actually used (IN_USE / COMPLETED).
// Use for cleaning up test batches that never made it to a real device.
export async function deleteBatch(batchId: string) {
  await requireAdmin();
  const live = await prisma.cartridge.count({
    where: { batchId, status: { in: ['IN_USE', 'COMPLETED'] } },
  });
  if (live > 0) {
    throw new Error(`Cannot delete: ${live} cartridge(s) were used. Recall the batch instead.`);
  }
  await prisma.$transaction([
    prisma.cartridge.deleteMany({ where: { batchId } }),
    prisma.cartridgeBatch.delete({ where: { id: batchId } }),
  ]);
  revalidatePath('/admin/cartridges');
  redirect('/admin/cartridges');
}

// Inline-edit autosave from the cartridges hub table. One Notes field —
// closingComment was retired (merged conceptually into experimentNotes;
// legacy values stay in DB read-only). Editable at any status — operator
// jots seed lot / growing conditions from the moment a batch is produced
// (STOCK) and keeps appending through IN_USE → COMPLETED. Existence check
// only — no status gate.
export async function saveCartridgeNotes(cartridgeId: string, notes: string) {
  await requireUser();
  if (!cartridgeId) throw new Error('cartridgeId required');
  const c = await prisma.cartridge.findUnique({ where: { id: cartridgeId }, select: { id: true, batchId: true } });
  if (!c) throw new Error('Cartridge not found');
  const trimmed = notes.trim();
  await prisma.cartridge.update({
    where: { id: cartridgeId },
    data: { experimentNotes: trimmed || null },
  });
  revalidatePath('/cartridges');
  revalidatePath(`/admin/cartridges/batch/${c.batchId}`);
}

// Delete one cycle photo from the M60 backend (event row + file on disk).
// Invoked from the gallery modal — destructive, no undo. requireUser() is
// enough; no admin gate since the operator already has full access to the
// photos hub.
export async function deleteCyclePhoto(eventId: number) {
  await requireUser();
  if (!Number.isInteger(eventId)) throw new Error('eventId required');
  const { deleteCyclePhotoById } = await import('@/lib/fitotech-api');
  const ok = await deleteCyclePhotoById(eventId);
  if (!ok) throw new Error('M60 delete failed');
  revalidatePath('/cartridges');
}

// Inline-edit autosave for harvest weight. Allowed on IN_USE (running cycle
// — operator's mid-cycle partial harvest / progressive weigh-ins) AND on
// COMPLETED (final harvest number). Empty / 0 clears, otherwise a non-
// negative number; decimal grams allowed.
export async function saveCartridgeHarvestGrams(cartridgeId: string, raw: string) {
  await requireUser();
  if (!cartridgeId) throw new Error('cartridgeId required');
  const c = await prisma.cartridge.findUnique({ where: { id: cartridgeId }, select: { id: true, status: true, batchId: true } });
  if (!c) throw new Error('Cartridge not found');
  if (c.status !== 'COMPLETED' && c.status !== 'IN_USE') {
    throw new Error(`Harvest editable only on running or completed cycles (status: ${c.status})`);
  }
  let harvestGrams: number | null = null;
  const trimmed = raw.trim();
  if (trimmed) {
    const n = Number(trimmed.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0) throw new Error('Harvest must be a non-negative number');
    harvestGrams = n;
  }
  await prisma.cartridge.update({ where: { id: cartridgeId }, data: { harvestGrams } });
  revalidatePath('/cartridges');
  revalidatePath(`/admin/cartridges/batch/${c.batchId}`);
}

// Experiment journal — operator fills these in after a cycle is COMPLETED.
// Cartridge must already be COMPLETED (auto-detected via cycle_reset OR
// closed manually via endCycle). Free-form fields, all optional / clearable.
// closingPhotoUrl is a fitotech.lu/photos/... URL pasted from the dashboard feed.
// fitotech.lu now keeps photos indefinitely, but we still snapshot the bytes
// into `closingPhotoData` (bytea) so a removed photo on the device side
// doesn't break the CRM history. Bytes are served via /admin/experiments/[id]/photo.
const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
const PHOTO_FETCH_TIMEOUT_MS = 15_000;

async function fetchPhotoBytes(url: string): Promise<Uint8Array<ArrayBuffer>> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), PHOTO_FETCH_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(url, { signal: ctrl.signal, redirect: 'follow' });
  } catch (e) {
    throw new Error(
      `Could not fetch photo: ${e instanceof Error ? e.message : 'network error'}`,
    );
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    throw new Error(`Could not fetch photo: HTTP ${res.status}`);
  }
  const ct = res.headers.get('content-type') || '';
  if (!/^image\/(jpeg|jpg|png|webp)/i.test(ct)) {
    throw new Error(`Could not fetch photo: unexpected content-type "${ct || 'unknown'}"`);
  }
  const ab = await res.arrayBuffer();
  if (ab.byteLength === 0) throw new Error('Could not fetch photo: empty body');
  if (ab.byteLength > MAX_PHOTO_BYTES) {
    throw new Error(
      `Could not fetch photo: too large (${ab.byteLength} bytes, cap is ${MAX_PHOTO_BYTES})`,
    );
  }
  // Prisma's Bytes field wants Uint8Array<ArrayBuffer> specifically (not the
  // wider ArrayBufferLike). Allocate a fresh ArrayBuffer and copy into it so
  // the type is exact.
  const out = new Uint8Array(new ArrayBuffer(ab.byteLength));
  out.set(new Uint8Array(ab));
  return out;
}

export async function updateExperimentJournal(formData: FormData) {
  await requireAdmin();
  const cartridgeId = String(formData.get('cartridgeId') || '');
  if (!cartridgeId) throw new Error('cartridgeId required');

  const c = await prisma.cartridge.findUnique({ where: { id: cartridgeId } });
  if (!c) throw new Error('Cartridge not found');
  if (c.status !== 'IN_USE' && c.status !== 'COMPLETED') {
    throw new Error(`Journal only editable on active or completed cartridges (status is ${c.status})`);
  }

  // experimentNotes is the cycle-long lab-notebook field: editable as soon as
  // the cartridge becomes IN_USE so the operator can record starting conditions
  // (planting weight, fertilizer use, etc.) and keep appending notes during the
  // run. Closing fields are summary-only — locked until COMPLETED.
  const notesRaw   = String(formData.get('experimentNotes') || '').trim();
  const harvestRaw = String(formData.get('harvestGrams') || '').trim();
  const photoRaw   = String(formData.get('closingPhotoUrl') || '').trim();

  if (c.status === 'IN_USE') {
    // Only the lab-notebook field is mutable while the cycle is running.
    await prisma.cartridge.update({
      where: { id: cartridgeId },
      data: { experimentNotes: notesRaw || null },
    });
    revalidatePath('/admin/experiments');
    revalidatePath(`/admin/experiments/${cartridgeId}`);
    revalidatePath(`/admin/cartridges/batch/${c.batchId}`);
    redirect('/admin/experiments');
  }

  let harvestGrams: number | null = null;
  if (harvestRaw) {
    const n = Number(harvestRaw.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0) throw new Error('Harvest grams must be a non-negative number');
    harvestGrams = n;
  }

  // Photo handling:
  // - empty → clear url + data
  // - unchanged vs stored url → leave both untouched
  // - changed → validate URL, fetch bytes server-side, then save url + data atomically
  // Comment / grams are written first so that on a fetch failure they aren't lost.
  let photoUpdate:
    | { mode: 'clear' }
    | { mode: 'noop' }
    | { mode: 'replace'; url: string; data: Uint8Array<ArrayBuffer> } = { mode: 'noop' };

  if (!photoRaw) {
    if (c.closingPhotoUrl || c.closingPhotoData) photoUpdate = { mode: 'clear' };
  } else {
    try {
      new URL(photoRaw);
    } catch {
      throw new Error('Closing photo URL is not a valid URL');
    }
    if (photoRaw !== c.closingPhotoUrl || !c.closingPhotoData) {
      // Save text fields first so a fetch failure doesn't drop notes / comment / grams.
      await prisma.cartridge.update({
        where: { id: cartridgeId },
        data: { experimentNotes: notesRaw || null, harvestGrams },
      });
      const buf = await fetchPhotoBytes(photoRaw);
      photoUpdate = { mode: 'replace', url: photoRaw, data: buf };
    }
  }

  if (photoUpdate.mode === 'clear') {
    await prisma.cartridge.update({
      where: { id: cartridgeId },
      data: {
        experimentNotes: notesRaw || null,
        harvestGrams,
        closingPhotoUrl: null,
        closingPhotoData: null,
      },
    });
  } else if (photoUpdate.mode === 'replace') {
    await prisma.cartridge.update({
      where: { id: cartridgeId },
      data: {
        experimentNotes: notesRaw || null,
        harvestGrams,
        closingPhotoUrl: photoUpdate.url,
        closingPhotoData: photoUpdate.data,
      },
    });
  } else {
    await prisma.cartridge.update({
      where: { id: cartridgeId },
      data: { experimentNotes: notesRaw || null, harvestGrams },
    });
  }

  revalidatePath('/admin/experiments');
  revalidatePath(`/admin/experiments/${cartridgeId}`);
  revalidatePath(`/admin/cartridges/batch/${c.batchId}`);
  redirect('/admin/experiments');
}

// End an IN_USE cartridge's cycle manually. Used when operator harvested
// or removed the cartridge without a cycle_reset detection.
// Frees the ArUco pair for recycling.
export async function endCycle(cartridgeId: string) {
  await requireAdmin();
  const c = await prisma.cartridge.findUnique({ where: { id: cartridgeId } });
  if (!c) throw new Error('Cartridge not found');
  if (c.status !== 'IN_USE') throw new Error(`Cannot end cycle: status is ${c.status}, not IN_USE`);
  await prisma.cartridge.update({
    where: { id: cartridgeId },
    data: { status: 'COMPLETED', completedAt: new Date() },
  });
  revalidatePath(`/admin/cartridges/batch/${c.batchId}`);
  revalidatePath('/admin/cartridges');
  return { ok: true };
}
