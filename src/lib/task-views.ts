import {
  fmtDueDayLux,
  fmtTimeLux,
  luxDateInputValue,
  luxDayStart,
  luxWallClockToInstant,
} from './date';

// ─────────────────────────────────────────────────────────────────────
// What "today", "scheduled" and "overdue" mean for a task — in one place, so
// the list, its counts and the rows on a person's page cannot disagree.
//
// Pure functions of a task and a clock, no server imports: the task list is a
// client component and recomputes these on every tick of its own state.
//
// A date with no time is a whole Luxembourg day (`allDay`, `dueAt` = the start
// of that day). Such a task is not overdue on the day itself — only from the
// next morning. A task with a time is overdue the minute it passes.
// ─────────────────────────────────────────────────────────────────────

type Instant = Date | string;
const ms = (d: Instant) => (d instanceof Date ? d : new Date(d)).getTime();

type Dated = { dueAt: Instant | null; allDay?: boolean; done: boolean };

/** The instant the Luxembourg day *after* `now` begins. */
export function luxNextDayStart(now: Date): Date {
  const [y, m, d] = luxDateInputValue(now).split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  return luxWallClockToInstant(next) ?? new Date(now.getTime() + 86_400_000);
}

/** "2026-12-04" for the Luxembourg day after `now` — what a date input wants. */
export function luxTomorrowValue(now: Date): string {
  return luxDateInputValue(luxNextDayStart(now));
}

export function isOverdueTask(t: Dated, now: Date): boolean {
  if (t.done || !t.dueAt) return false;
  const due = ms(t.dueAt);
  return t.allDay ? due < luxDayStart(now).getTime() : due < now.getTime();
}

/** Due today, or already past due. */
export function isTodayTask(t: Dated, now: Date): boolean {
  return !t.done && !!t.dueAt && ms(t.dueAt) < luxNextDayStart(now).getTime();
}

/** Has a date, and it is after today. */
export function isScheduledTask(t: Dated, now: Date): boolean {
  return !t.done && !!t.dueAt && ms(t.dueAt) >= luxNextDayStart(now).getTime();
}

export type DueTone = 'overdue' | 'today' | 'plain';

/** How the due date reads on a row, and which of the three tones it takes. */
export function dueLine(
  t: Dated,
  now: Date,
): { text: string; tone: DueTone } | null {
  if (!t.dueAt) return null;
  const d = t.dueAt instanceof Date ? t.dueAt : new Date(t.dueAt);
  const day = fmtDueDayLux(d, now);
  const label = t.allDay ? day : `${day} · ${fmtTimeLux(d)}`;
  if (isOverdueTask(t, now)) return { text: `Overdue · ${label}`, tone: 'overdue' };
  if (!t.done && luxDateInputValue(d) === luxDateInputValue(now)) return { text: label, tone: 'today' };
  return { text: label, tone: 'plain' };
}

/**
 * The manual order: `sortOrder`, and for rows that share one — which is every
 * task written before the list could be reordered — newest first, which is
 * how the list read before. New tasks take `max + 1`, so they land at the end.
 */
export function byManualOrder(
  a: { sortOrder: number; createdAt: string; id: string },
  b: { sortOrder: number; createdAt: string; id: string },
): number {
  if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  return a.id < b.id ? -1 : 1;
}
