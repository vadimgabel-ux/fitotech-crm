// Every human-facing date and time in this app is Luxembourg-local, whatever
// zone the server happens to run in (it is UTC in Docker). A date rendered in
// the server's zone makes a harvest recorded at 00:30 local read as the
// previous day, and a time sliced out of an ISO string is wrong by one or two
// hours for every reading taken here — so neither is done anywhere.
export const fmtDate = (d: Date) => fmtDateLux(d);

export const fmtDateShort = (d: Date) => fmtDateShortLux(d);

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

// 24-hour wall-clock time as it was read off the meter in Luxembourg — "14:05".
export const fmtTimeLux = (d: Date) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: LUX_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);

// Values for <input type="date"> and <input type="datetime-local">, which both
// want a *local* wall-clock string. Slicing an ISO string hands the control a
// UTC reading, so a 00:30 measurement comes back into the form as 23:30 on the
// day before.
const luxParts = (d: Date) => {
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: LUX_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? '00';
  // Intl renders midnight as "24" in some ICU versions for hour12:false.
  const hour = get('hour') === '24' ? '00' : get('hour');
  return { y: get('year'), m: get('month'), d: get('day'), hh: hour, mm: get('minute') };
};

export const luxDateInputValue = (d: Date = new Date()) => {
  const { y, m, d: day } = luxParts(d);
  return `${y}-${m}-${day}`;
};

export const luxDateTimeInputValue = (d: Date = new Date()) => {
  const { y, m, d: day, hh, mm } = luxParts(d);
  return `${y}-${m}-${day}T${hh}:${mm}`;
};

// UTC offset of Europe/Luxembourg at a given instant, in milliseconds.
export function luxOffsetMs(at: Date): number {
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

// ─────────────────────────────────────────────────────────────────────
// The other direction: a Luxembourg wall-clock reading → the instant it
// names. Needed wherever a date and a time arrive as separate strings —
// an <input type="date"> plus an <input type="time">, or the hub's
// `due_date` / `due_time` columns, which were written by a browser in
// Luxembourg and mean nothing in any other zone.
//
// `new Date('2026-11-25T09:00')` would read the string in the *server's*
// zone, which is UTC in Docker: an hour or two off for every task.
// ─────────────────────────────────────────────────────────────────────

// "2026-11-25" + "09:30" → the instant 09:30 Luxembourg time on that day.
// A missing or malformed time means the start of that Luxembourg day, which
// callers pair with an `allDay` flag so nothing ever renders a 00:00 that the
// user never typed.
export function luxWallClockToInstant(date: string, time?: string | null): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  if (!d) return null;
  const t = /^(\d{1,2}):(\d{2})/.exec((time ?? '').trim());
  const [y, mo, day] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const hh = t ? Number(t[1]) : 0;
  const mm = t ? Number(t[2]) : 0;
  if (mo < 1 || mo > 12 || day < 1 || day > 31 || hh > 23 || mm > 59) return null;

  // Guess with the offset that applies *at* the guessed instant, then correct
  // once: the only instants where one pass is not enough are inside the single
  // skipped or repeated hour of a DST switch, and the second pass settles those
  // on the same side of the switch as the browser would.
  const naive = Date.UTC(y, mo - 1, day, hh, mm);
  const first = new Date(naive - luxOffsetMs(new Date(naive)));
  const corrected = new Date(naive - luxOffsetMs(first));
  return corrected;
}

// The date part of a Luxembourg instant, as an <input type="date"> wants it.
export const luxDatePart = (d: Date) => luxDateInputValue(d);

// The time part, as an <input type="time"> wants it — "09:30".
export function luxTimePart(d: Date): string {
  const { hh, mm } = luxParts(d);
  return `${hh}:${mm}`;
}

// Is this instant before the start of today in Luxembourg, i.e. overdue?
export function isOverdueLux(dueAt: Date, now: Date = new Date()): boolean {
  return dueAt.getTime() < now.getTime();
}

// "today" / "tomorrow" / "25 Nov" — how a due date reads on a phone.
export function fmtDueDayLux(d: Date, now: Date = new Date()): string {
  const day = luxDateInputValue(d);
  const today = luxDateInputValue(now);
  const tomorrow = luxDateInputValue(new Date(now.getTime() + 86_400_000));
  const yesterday = luxDateInputValue(new Date(now.getTime() - 86_400_000));
  if (day === today) return 'Today';
  if (day === tomorrow) return 'Tomorrow';
  if (day === yesterday) return 'Yesterday';
  return fmtDateShortLux(d);
}

// The instant at which the current Luxembourg calendar day began — what
// "today" means for anything the office compares against a wall clock.
export function luxDayStart(now: Date = new Date()): Date {
  return luxWallClockToInstant(luxDateInputValue(now)) ?? now;
}

// "Friday 28 November" — the date as a person says it out loud. Used as the
// one line of context under "Today"; no year, because nobody opening the app
// in the morning is unsure which year it is.
export const fmtWeekdayLux = (d: Date = new Date()) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: LUX_TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(d);
