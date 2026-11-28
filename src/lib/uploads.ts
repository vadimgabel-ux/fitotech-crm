import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';

// ─────────────────────────────────────────────────────────────────────
// The files that came over from the old hub.
//
// `Document` and `TaskAttachment` have carried four columns about a file since
// the migration — `stored` (the name on disk), `filename` (what it was called
// when it was uploaded), `mime` and `size` — and every screen that showed one
// had to end with "not downloadable yet". The bytes are on the server, under
// UPLOAD_DIR; this module hands them to the browser.
//
// Three rules it exists to keep in one place:
//
//   1. `stored` is a bare file name, never a path. It is read out of the
//      database, so it is treated as input: a value containing a separator or
//      a `..` segment is refused rather than resolved, and the resolved path
//      is checked to be inside the upload directory even after that.
//   2. The response streams. An 18 MB brochure is not read into memory to be
//      written out again.
//   3. Only a PDF or an image opens in place. Anything else — the hub left a
//      stored .html file among the documents — is sent as an attachment with
//      `nosniff`, so a stored file can never execute as a page on the CRM's
//      own origin and read somebody's session.
// ─────────────────────────────────────────────────────────────────────

/** Where the files live, or null when the server has no storage configured. */
export function uploadDir(): string | null {
  const raw = process.env.UPLOAD_DIR?.trim();
  if (!raw) return null;
  return path.resolve(raw);
}

/** A `stored` value is a single file name and nothing else. */
function isSafeStoredName(stored: string): boolean {
  if (!stored || stored.includes('\0')) return false;
  if (stored === '.' || stored === '..') return false;
  return path.basename(stored) === stored;
}

/** Absolute path of a stored file, or null if it cannot be one. */
export function storedFilePath(stored: string | null | undefined): string | null {
  const dir = uploadDir();
  if (!dir || !stored || !isSafeStoredName(stored)) return null;
  const full = path.join(dir, stored);
  // Belt and braces: even a name that passed the check above must resolve to
  // something inside the directory.
  if (full !== path.normalize(full) || !full.startsWith(dir + path.sep)) return null;
  return full;
}

export type StoredState = 'ok' | 'missing' | 'unstorable' | 'unconfigured';

/**
 * Is this file actually on disk? Used by the list and detail screens so they
 * can offer a download that works, and say plainly when one would not — a
 * button that 404s is worse than a sentence.
 */
export async function storedFileState(stored: string | null | undefined): Promise<StoredState> {
  if (!uploadDir()) return 'unconfigured';
  if (!stored) return 'unstorable';
  const full = storedFilePath(stored);
  if (!full) return 'unstorable';
  try {
    const s = await stat(full);
    return s.isFile() ? 'ok' : 'missing';
  } catch {
    return 'missing';
  }
}

/** The same question for a page's worth of rows, in one pass. */
export async function storedFileStates(
  storedNames: (string | null | undefined)[],
): Promise<Map<string, StoredState>> {
  const unique = [...new Set(storedNames.filter((s): s is string => !!s))];
  const states = await Promise.all(unique.map((s) => storedFileState(s)));
  return new Map(unique.map((s, i) => [s, states[i]]));
}

const EXT_MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.json': 'application/json',
  '.zip': 'application/zip',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

/** The recorded type, or the one the extension implies, or a last resort. */
export function contentTypeFor(mime: string | null | undefined, stored: string, filename?: string | null) {
  const recorded = mime?.trim();
  if (recorded) return recorded;
  const ext = path.extname(filename || stored).toLowerCase();
  return EXT_MIME[ext] ?? 'application/octet-stream';
}

/**
 * Opens in the browser, or saves to disk? A PDF and a photo of a business card
 * are things to look at — making them download is a tap and a trip to the
 * Files app for nothing. An SVG is an image that can carry script, so it is
 * never inline.
 */
function opensInline(type: string): boolean {
  const t = type.toLowerCase();
  if (t.startsWith('image/svg')) return false;
  return t.startsWith('image/') || t.startsWith('application/pdf');
}

/** RFC 6266: the plain name for old clients, the UTF-8 one for everybody else. */
function contentDisposition(filename: string, inline: boolean): string {
  const fallback = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(filename);
  return `${inline ? 'inline' : 'attachment'}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

export type StoredFileRow = {
  stored: string | null;
  filename: string | null;
  mime: string | null;
};

function message(status: number, text: string) {
  return new Response(`${text}\n`, {
    status,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

/**
 * Stream one stored file, or explain in a sentence why it cannot be streamed.
 * `download` forces a save even for a PDF — the download link beside the
 * "open" one on a detail screen.
 */
export async function serveStoredFile(
  row: StoredFileRow,
  { download = false }: { download?: boolean } = {},
): Promise<Response> {
  if (!uploadDir()) {
    return message(
      503,
      'File storage is not set up on this server yet, so this file cannot be opened. ' +
        'Set UPLOAD_DIR to the directory holding the uploads and restart the CRM.',
    );
  }
  if (!row.stored) {
    return message(
      404,
      'This record has no file attached to it — only a title. There is nothing to open.',
    );
  }

  const full = storedFilePath(row.stored);
  if (!full) {
    return message(
      400,
      `"${row.stored}" is not a usable file name, so the CRM will not go looking for it.`,
    );
  }

  let size: number;
  try {
    const s = await stat(full);
    if (!s.isFile()) throw new Error('not a file');
    size = s.size;
  } catch {
    return message(
      404,
      `The file is missing from the server. The CRM still has its details — ` +
        `"${row.filename ?? row.stored}", stored as ${row.stored} — but nothing of that name ` +
        `is in the upload directory. It was probably never copied over from the old hub.`,
    );
  }

  const type = contentTypeFor(row.mime, row.stored, row.filename);
  const inline = !download && opensInline(type);
  const name = row.filename?.trim() || row.stored;

  const stream = Readable.toWeb(
    createReadStream(full),
  ) as unknown as ReadableStream<Uint8Array>;

  return new Response(stream, {
    status: 200,
    headers: {
      'content-type': type,
      'content-length': String(size),
      'content-disposition': contentDisposition(name, inline),
      // The recorded type is authoritative; never let the browser guess a
      // different one out of the bytes.
      'x-content-type-options': 'nosniff',
      // Signed in, so never a shared cache; the browser may keep it for the
      // session because `stored` names are content-addressed and immutable.
      'cache-control': 'private, max-age=0, must-revalidate',
    },
  });
}
