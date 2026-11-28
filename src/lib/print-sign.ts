import crypto from 'node:crypto';

// Stateless signed URLs for "print direct" — lets the Automator helper app
// fetch the stickers PDF without a CRM session cookie. The HMAC binds the
// batch id and an expiry timestamp so a leaked URL stops working after the
// TTL elapses. Truncated to 32 hex chars (128 bits) — plenty for short TTLs.
//
// PRINT_SIGNING_SECRET must be set in CRM env. Rotating it invalidates all
// outstanding signed URLs immediately, which is the intended kill-switch.

const TTL_DEFAULT_SECONDS = 60 * 60; // 1h — long enough that the batch page
// can render a signed URL and the operator still has time to click Print
// after walking back to the label printer.

function getSecret(): string {
  const s = process.env.PRINT_SIGNING_SECRET;
  if (!s) throw new Error('PRINT_SIGNING_SECRET env var is not set');
  return s;
}

function sign(batchId: string, exp: number): string {
  return crypto
    .createHmac('sha256', getSecret())
    .update(`${batchId}|${exp}`)
    .digest('hex')
    .slice(0, 32);
}

export function signPrintUrl(batchId: string, ttlSeconds = TTL_DEFAULT_SECONDS): { sig: string; exp: number } {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return { sig: sign(batchId, exp), exp };
}

export function verifyPrintSig(batchId: string, sigRaw: string | null, expRaw: string | null): boolean {
  if (!sigRaw || !expRaw) return false;
  const exp = Number.parseInt(expRaw, 10);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = sign(batchId, exp);
  if (sigRaw.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(sigRaw), Buffer.from(expected));
  } catch {
    return false;
  }
}
