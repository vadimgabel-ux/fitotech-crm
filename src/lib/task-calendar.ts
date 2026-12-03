import { luxDateInputValue, luxTimePart } from './date';

// ─────────────────────────────────────────────────────────────────────
// The month grid of the task calendar, as plain data.
//
// A "day" is a Luxembourg calendar day written `YYYY-MM-DD`; a "month" is
// `YYYY-MM`. Both are only ever labels: the grid is built with UTC arithmetic
// on those labels, so it comes out the same on a server in UTC and a phone in
// Luxembourg (the earlier outreach calendar used local `getDay()` and so was
// right only where it happened to run). The one place an instant becomes a day
// is `luxDateInputValue`, the same function the list uses for "today".
//
// Which tasks are *overdue* is not decided here — that stays in task-views.ts.
// ─────────────────────────────────────────────────────────────────────

const DAY_MS = 86_400_000;
const MAX_SPAN_DAYS = 366;

const utc = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const keyOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** `?m=` / `?day=` values are untrusted: only a real month or day passes. */
export function parseMonth(s: string | null | undefined): string | null {
  return s && /^\d{4}-(0[1-9]|1[0-2])$/.test(s) ? s : null;
}
export function parseDay(s: string | null | undefined): string | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  return keyOf(utc(s)) === s ? s : null;
}

export const monthOfDay = (key: string) => key.slice(0, 7);

export function shiftMonth(ym: string, by: number): string {
  const [y, m] = ym.split('-').map(Number);
  return keyOf(Date.UTC(y, m - 1 + by, 1)).slice(0, 7);
}

export const monthLabel = (ym: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(
    new Date(`${ym}-01T12:00:00Z`),
  );

export const dayLabel = (key: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date(`${key}T12:00:00Z`),
  );

/** Weeks of day keys, Monday first, covering the whole month (5 or 6 rows). */
export function monthGrid(ym: string): string[][] {
  const [y, m] = ym.split('-').map(Number);
  const first = Date.UTC(y, m - 1, 1);
  const lead = (new Date(first).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const rows = Math.ceil((lead + days) / 7);
  const weeks: string[][] = [];
  for (let w = 0; w < rows; w++) {
    weeks.push(Array.from({ length: 7 }, (_, i) => keyOf(first + (w * 7 + i - lead) * DAY_MS)));
  }
  return weeks;
}

type Spanning = {
  dueAt: string | null;
  dueEndAt: string | null;
  allDay: boolean;
};

/** First and last Luxembourg day a task covers, or null if it has no date. */
export function taskSpan(t: Spanning): { start: string; end: string } | null {
  if (!t.dueAt) return null;
  const start = luxDateInputValue(new Date(t.dueAt));
  if (!t.dueEndAt) return { start, end: start };
  let e = new Date(t.dueEndAt);
  // A timed task that ends at midnight ends the evening before; an all-day
  // task's end is stored as the start of its last day and is inclusive.
  if (!t.allDay && luxTimePart(e) === '00:00') e = new Date(e.getTime() - 60_000);
  let end = luxDateInputValue(e);
  if (end < start) end = start;
  if (utc(end) - utc(start) > MAX_SPAN_DAYS * DAY_MS) end = keyOf(utc(start) + MAX_SPAN_DAYS * DAY_MS);
  return { start, end };
}

export type DayEntry<T> = { task: T; nth: number; of: number };

/** Tasks by day, for the days between `from` and `to` (inclusive) only. */
export function indexByDay<T extends Spanning & { sortOrder: number; createdAt: string; id: string }>(
  tasks: T[],
  from: string,
  to: string,
): Map<string, DayEntry<T>[]> {
  const out = new Map<string, DayEntry<T>[]>();
  for (const task of tasks) {
    const span = taskSpan(task);
    if (!span || span.end < from || span.start > to) continue;
    const of = Math.round((utc(span.end) - utc(span.start)) / DAY_MS) + 1;
    const a = span.start < from ? from : span.start;
    const b = span.end > to ? to : span.end;
    for (let ms = utc(a); ms <= utc(b); ms += DAY_MS) {
      const k = keyOf(ms);
      const list = out.get(k) ?? [];
      list.push({ task, nth: Math.round((ms - utc(span.start)) / DAY_MS) + 1, of });
      out.set(k, list);
    }
  }
  const clock = (t: Spanning) => (t.allDay || !t.dueAt ? '' : luxTimePart(new Date(t.dueAt)));
  for (const list of out.values()) {
    // All-day first, then by the clock, then in the order the list keeps.
    list.sort((x, y) => {
      const cx = clock(x.task);
      const cy = clock(y.task);
      if (cx !== cy) return cx < cy ? -1 : 1;
      return x.task.sortOrder - y.task.sortOrder || (x.task.id < y.task.id ? -1 : 1);
    });
  }
  return out;
}
