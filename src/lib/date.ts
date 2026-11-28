export const fmtDate = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

export const fmtDateShort = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

export function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function mondayOf(d: Date): Date {
  const out = new Date(d);
  const day = (out.getDay() + 6) % 7;
  out.setDate(out.getDate() - day);
  out.setHours(0, 0, 0, 0);
  return out;
}

export function weekRangeLabel(monday: Date): string {
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  return `${fmtDateShort(monday)} – ${fmtDateShort(sunday)}`;
}

// ─────────────────────────────────────────────────────────────────────
// Luxembourg-local formatting + month boundaries.
//
// The server may run in UTC (Docker) while the office reads the screen in
// Luxembourg, so anything timestamp-shaped that a human compares against a
// parcel or a bank statement is rendered in Europe/Luxembourg explicitly
// rather than in the server's zone.
// ─────────────────────────────────────────────────────────────────────

export const LUX_TZ = 'Europe/Luxembourg';

export const fmtDateLux = (d: Date) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: LUX_TZ,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);

export const fmtDateShortLux = (d: Date) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: LUX_TZ, day: '2-digit', month: 'short' }).format(d);

export const fmtDateTimeLux = (d: Date) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: LUX_TZ,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);

// UTC offset of Europe/Luxembourg at a given instant, in milliseconds.
function luxOffsetMs(at: Date): number {
  const label = new Intl.DateTimeFormat('en-US', {
    timeZone: LUX_TZ,
    timeZoneName: 'longOffset',
  }).format(at);
  const m = label.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!m) return 0;
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 3_600_000 + Number(m[3]) * 60_000);
}

// The instant at which the current Luxembourg calendar month began.
// (EU DST switches happen on a Sunday at 02:00/03:00, never at a month's
// first midnight, so correcting the guess by one offset lookup is exact.)
export function luxMonthStart(now: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: LUX_TZ,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? '0');
  const guess = new Date(Date.UTC(get('year'), get('month') - 1, 1, 0, 0, 0));
  return new Date(guess.getTime() - luxOffsetMs(guess));
}

export const luxMonthLabel = (d: Date = new Date()) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: LUX_TZ, month: 'long', year: 'numeric' }).format(d);
