// ─────────────────────────────────────────────────────────────────────
// The write half of the upload directory: putting a photographed business card
// on disk under UPLOAD_DIR.
//
// Reading, path safety and content types live in `src/lib/uploads.ts`, which
// serves every stored file; this module only adds the bytes and the name. The
// name follows the team hub's own convention exactly, because production's
// UPLOAD_DIR is the same directory the hub's files are already in:
//
//     card-<16 hex>.jpg | .png | .webp
//
// A row stores that name and never a path, so the directory can move with an
// environment variable and nothing in the database needs rewriting.
// ─────────────────────────────────────────────────────────────────────

import { randomBytes } from 'node:crypto';
import { mkdir, readdir, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { storedFilePath, uploadDir } from '@/lib/uploads';

/** The only shape a card photo name may have — checked before any disk access. */
export const CARD_PHOTO_NAME = /^card-[0-9a-f]{16}\.(jpg|png|webp)$/;

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * A fresh stored name, generated the way the hub generates one: the `card-`
 * prefix, eight random bytes as hex, and the extension that matches the bytes.
 * The hub wrote `.jpg` for anything that was not PNG; a WebP called `.jpg` is a
 * small lie that the download route would then serve with the wrong type, so
 * WebP keeps its own extension here.
 */
export function cardPhotoName(mime: string): string {
  const ext = EXT[mime] ?? 'jpg';
  return `card-${randomBytes(8).toString('hex')}.${ext}`;
}

/** True when this server has somewhere to put a photo at all. */
export const cardPhotoStorageReady = (): boolean => uploadDir() !== null;

/**
 * Writes the bytes under their stored name. Returns the name on success and
 * null when there is nowhere to write or the write failed — a scan whose photo
 * could not be kept is still a scan, and the caller says so rather than failing.
 */
export async function writeCardPhoto(stored: string, bytes: Uint8Array): Promise<string | null> {
  const full = storedFilePath(stored);
  if (!full) return null;
  try {
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, bytes);
    return stored;
  } catch (e) {
    console.error('[card-photo] not stored:', e instanceof Error ? e.message : e);
    return null;
  }
}

/** The size of a stored photo, or null if it is not there. */
export async function cardPhotoSize(stored: string): Promise<number | null> {
  const full = storedFilePath(stored);
  if (!full) return null;
  try {
    const s = await stat(full);
    return s.isFile() ? s.size : null;
  } catch {
    return null;
  }
}

export const cardPhotoExists = async (stored: string): Promise<boolean> =>
  (await cardPhotoSize(stored)) !== null;

/**
 * Photos that were taken and then abandoned — somebody snapped a card and
 * walked away without saving — are swept here, as the hub swept them, on the
 * rare call that writes a new one. Only `card-` files older than a day are
 * considered, and only ones nothing in the database points at.
 *
 * `isReferenced` is handed every candidate at once, so the caller can ask the
 * database a single question.
 */
export async function sweepAbandonedCardPhotos(
  isReferenced: (names: string[]) => Promise<Set<string>>,
): Promise<number> {
  const dir = uploadDir();
  if (!dir) return 0;

  const cutoff = Date.now() - 24 * 3600 * 1000;
  let names: string[];
  try {
    names = await readdir(dir);
  } catch {
    return 0;
  }

  const stale: string[] = [];
  for (const name of names) {
    if (!CARD_PHOTO_NAME.test(name)) continue;
    const full = storedFilePath(name);
    if (!full) continue;
    try {
      if ((await stat(full)).mtimeMs > cutoff) continue;
    } catch {
      continue;
    }
    stale.push(name);
  }
  if (!stale.length) return 0;

  const keep = await isReferenced(stale);
  let removed = 0;
  for (const name of stale) {
    if (keep.has(name)) continue;
    const full = storedFilePath(name);
    if (!full) continue;
    try {
      await unlink(full);
      removed += 1;
    } catch {
      // A file that will not delete is not worth failing an upload over.
    }
  }
  return removed;
}
