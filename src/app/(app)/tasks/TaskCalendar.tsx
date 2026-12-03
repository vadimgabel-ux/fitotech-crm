'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { luxDateInputValue, luxTimePart, luxWallClockToInstant } from '@/lib/date';
import {
  WEEKDAYS,
  dayLabel,
  indexByDay,
  monthGrid,
  monthLabel,
  shiftMonth,
} from '@/lib/task-calendar';
import { isOverdueTask } from '@/lib/task-views';
import type { ListTask } from './list-data';
import type { Item, Ops } from './list-model';
import { TaskListRow } from './TaskListRow';

// The calendar: the same tasks as the list, laid out by day.
//
// It owns nothing. The tasks, the clock, the writes and the detail panel all
// belong to <TaskList>; this draws the month and the day that is open, and
// every change goes back up through `ops` — so a date set here is saved by the
// same action, with the same rollback, as one set in the list.
//
// A day is `YYYY-MM-DD` in Luxembourg. On a phone the month is compact (a
// number and a count per day) and the open day's tasks sit under it, as in
// iOS Calendar; from `md` the days carry task titles; from `lg` the open day
// sits beside the month instead of under it.

export type Sel = { kind: 'day'; key: string } | { kind: 'undated' } | null;

const CAP = 3;

type Props = {
  /** Tasks the current filter lets through, open and finished. */
  items: Item[];
  /** Open tasks with no date, in the same scope (group), whatever the filter. */
  undated: Item[];
  now: Date;
  ops: Ops;
  month: string;
  sel: Sel;
  onMonth: (ym: string) => void;
  onSel: (sel: Sel) => void;
  onToday: () => void;
  /** `null` dates nothing: the task goes to the undated pile. */
  onAdd: (title: string, dueDate: string | null) => void;
  /** Set a task's day, keeping its time. */
  onMoveTo: (k: string, dayKey: string) => void;
  rowExtras: (item: Item) => { groupName: string | null; stepOf: string | null };
  /** Bumped when something outside asks for the add field to be focused. */
  focusAdd: number;
  filterName: string;
};

const navBtn =
  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-800 active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2';

const openOf = (i: Item) => !i.done || i.lingering;

export function TaskCalendar({
  items,
  undated,
  now,
  ops,
  month,
  sel,
  onMonth,
  onSel,
  onToday,
  onAdd,
  onMoveTo,
  rowExtras,
  focusAdd,
  filterName,
}: Props) {
  const weeks = useMemo(() => monthGrid(month), [month]);
  const from = weeks[0][0];
  const to = weeks[weeks.length - 1][6];
  const todayKey = luxDateInputValue(now);
  const byDay = useMemo(() => indexByDay(items, from, to), [items, from, to]);
  const dragK = useRef<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [over, setOver] = useState<string | null>(null);
  const panelEl = useRef<HTMLElement>(null);
  const addEl = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState('');

  // The undated pile, and the day that is open, both come with a field to add
  // to them; "New task" elsewhere on the page lands in it.
  useEffect(() => {
    if (focusAdd > 0) addEl.current?.focus();
  }, [focusAdd]);

  function pick(key: string) {
    show({ kind: 'day', key });
  }

  function show(next: Sel) {
    onSel(next);
    // On a phone the day opens under the month: bring it into view.
    if (window.matchMedia('(max-width: 1023px)').matches) {
      window.setTimeout(() => panelEl.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
    }
  }

  const submit = () => {
    const t = draft.replace(/\s+/g, ' ').trim();
    setDraft('');
    if (t && sel) onAdd(t, sel.kind === 'day' ? sel.key : null);
  };

  const dayItems = (key: string) => byDay.get(key) ?? [];
  const openIn = (key: string) => dayItems(key).filter((e) => openOf(e.task));
  const doneIn = (key: string) => dayItems(key).filter((e) => !openOf(e.task));

  const selKey = sel?.kind === 'day' ? sel.key : null;
  const isThisMonth = month === todayKey.slice(0, 7);

  // ── One day cell ──────────────────────────────────────────────────────────
  function renderCell(k: string) {
    const inMonth = k.slice(0, 7) === month;
    const isToday = k === todayKey;
    const isSel = k === selKey;
    const open = openIn(k);
    const done = doneIn(k).length;
    const late = open.filter((e) => isOverdueTask(e.task, now)).length;
    const shown = open.slice(0, CAP);
    const label = [
      dayLabel(k),
      isToday ? 'today' : null,
      `${open.length} open ${open.length === 1 ? 'task' : 'tasks'}`,
      late > 0 ? `${late} overdue` : null,
      done > 0 ? `${done} completed` : null,
    ]
      .filter(Boolean)
      .join(', ');
    const canDrop = dragging && k >= todayKey;

    return (
      <div
        key={k}
        data-day={k}
        onDragOver={(e) => {
          if (!dragK.current || k < todayKey) return;
          e.preventDefault();
          setOver((cur) => (cur === k ? cur : k));
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver((cur) => (cur === k ? null : cur));
        }}
        onDrop={(e) => {
          e.preventDefault();
          const src = dragK.current;
          dragK.current = null;
          setDragging(false);
          setOver(null);
          if (src && k >= todayKey) onMoveTo(src, k);
        }}
        className={cn(
          'relative flex min-h-14 flex-col md:min-h-[7.5rem]',
          inMonth ? 'bg-white' : 'bg-neutral-50',
          isSel && 'bg-brand-50',
          over === k && canDrop && 'bg-brand-50 ring-2 ring-inset ring-brand-600',
        )}
      >
        {/* The whole cell is one button: a tap anywhere on a day opens it. */}
        <button
          type="button"
          aria-label={label}
          aria-pressed={isSel}
          onClick={() => pick(k)}
          className={cn(
            'absolute inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500',
            isSel && 'ring-2 ring-inset ring-brand-600',
          )}
        />
        <div className="pointer-events-none relative flex flex-col items-center gap-0.5 pt-1 md:items-stretch md:px-1.5 md:pt-1.5">
          <span
            aria-hidden="true"
            className={cn(
              'inline-flex h-7 min-w-7 items-center justify-center self-center rounded-full px-1 text-sm font-semibold tabular-nums md:self-start',
              isToday ? 'bg-brand-700 text-white' : inMonth ? 'text-neutral-900' : 'text-neutral-500',
            )}
          >
            {Number(k.slice(8))}
          </span>
          {/* Phone: just how many. */}
          {open.length > 0 && (
            <span
              aria-hidden="true"
              className={cn(
                'text-xs font-semibold tabular-nums md:hidden',
                late > 0 ? 'text-red-700' : 'text-neutral-700',
              )}
            >
              {late > 0 && '⚠ '}
              {open.length}
            </span>
          )}
        </div>

        {/* Desk: the titles. Each is its own button; the space between is the cell's. */}
        <div className="pointer-events-none relative hidden flex-col gap-1 px-1 pb-1 md:flex">
          {shown.map((e) => renderChip(e))}
          {open.length > shown.length && (
            <button
              type="button"
              onClick={() => pick(k)}
              className="pointer-events-auto inline-flex min-h-11 items-center rounded-md px-1.5 text-left text-xs font-medium text-neutral-800 active:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              +{open.length - shown.length} more
            </button>
          )}
          {done > 0 && <span className="px-1.5 text-xs tabular-nums text-neutral-600">{done} completed</span>}
        </div>
      </div>
    );
  }

  function renderChip(e: { task: Item; nth: number; of: number }) {
    const t = e.task;
    const overdue = isOverdueTask(t, now);
    const meta = [
      overdue ? 'Overdue' : null,
      e.of > 1 ? `Day ${e.nth} of ${e.of}` : !t.allDay && t.dueAt ? luxTimePart(new Date(t.dueAt)) : null,
    ]
      .filter(Boolean)
      .join(' · ');
    // A task that spans days has no single day to move to.
    const canDrag = !t.done && e.of === 1 && !t.dueEndAt;
    return (
      <button
        key={t.k}
        type="button"
        draggable={canDrag}
        onDragStart={(ev) => {
          ev.dataTransfer.effectAllowed = 'move';
          ev.dataTransfer.setData('text/plain', t.k);
          dragK.current = t.k;
          setDragging(true);
        }}
        onDragEnd={() => {
          dragK.current = null;
          setDragging(false);
          setOver(null);
        }}
        onClick={() => ops.openPanel(t.k)}
        aria-haspopup="dialog"
        aria-label={`${t.title}${meta ? `, ${meta}` : ''}. Open details.`}
        className={cn(
          'pointer-events-auto flex min-h-11 w-full min-w-0 flex-col justify-center rounded-md border-l-4 px-1.5 text-left text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
          overdue
            ? 'border-red-700 bg-red-50 text-red-800 active:bg-red-100'
            : 'border-brand-600 bg-brand-50 text-brand-800 active:bg-brand-100',
          canDrag && 'cursor-grab',
        )}
      >
        <span className="line-clamp-2 w-full break-words py-1 font-medium leading-snug">{t.title}</span>
        {meta && <span className="w-full break-words pb-1 tabular-nums leading-snug">{meta}</span>}
      </button>
    );
  }

  // ── The open day, or the pile without a date ──────────────────────────────
  const dayOpen = selKey ? openIn(selKey) : [];
  const dayDone = selKey ? doneIn(selKey) : [];

  const panel = (
    <aside
      ref={panelEl}
      aria-label={sel?.kind === 'undated' ? 'Tasks without a date' : sel ? dayLabel(sel.key) : 'Day'}
      className="scroll-mb-40 overflow-hidden rounded-xl border border-neutral-200 bg-white"
    >
      {!sel && (
        <div className="p-4">
          <p className="font-medium text-neutral-800">No day is open.</p>
          <p className="mt-1 max-w-prose text-sm text-neutral-600">
            Tap a day to see everything on it, or tap “without a date” for the tasks that are not on the calendar.
          </p>
        </div>
      )}

      {sel && (
        <>
          <div className="flex items-start justify-between gap-3 px-4 pt-4">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-neutral-900">
                {sel.kind === 'undated' ? 'Without a date' : dayLabel(sel.key)}
              </h2>
              <p className="text-sm tabular-nums text-neutral-600">
                {sel.kind === 'undated'
                  ? `${undated.length} open`
                  : `${dayOpen.length} open${dayDone.length > 0 ? ` · ${dayDone.length} completed` : ''}${sel.key === todayKey ? ' · today' : ''}`}
              </p>
            </div>
            <button type="button" onClick={() => onSel(null)} className={cn(navBtn, 'shrink-0')}>
              Close
            </button>
          </div>

          {sel.kind === 'undated' && (
            <p className="mt-1 max-w-prose px-4 text-sm text-neutral-600">
              These are not on the calendar yet. Open one and give it a date, and it appears on that day.
            </p>
          )}

          {sel.kind === 'day' && dayOpen.length === 0 && (
            <p className="px-4 pt-2 text-sm text-neutral-700">
              Nothing is due on this day{filterName !== 'All' ? ` in ${filterName}` : ''}. Type a title below to add a task.
            </p>
          )}
          {sel.kind === 'undated' && undated.length === 0 && (
            <p className="px-4 pt-2 text-sm text-neutral-700">Every open task has a date.</p>
          )}

          <ul aria-label="Tasks" className="mt-2 divide-y divide-neutral-100">
            {(sel.kind === 'day' ? dayOpen.map((e) => e.task) : undated).map((item) => (
              <TaskListRow
                key={item.k}
                item={item}
                depth={0}
                now={now}
                ops={ops}
                manual={false}
                {...rowExtras(item)}
                dropMark={null}
              />
            ))}
            <li className="flex items-center gap-0.5 pr-2 focus-within:bg-neutral-50">
              <span aria-hidden="true" className="inline-flex h-11 w-11 shrink-0 items-center justify-center">
                <svg viewBox="0 0 20 20" className="h-5 w-5 text-brand-700" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M10 4v12M4 10h12" />
                </svg>
              </span>
              <input
                ref={addEl}
                type="text"
                value={draft}
                maxLength={300}
                aria-label={sel.kind === 'day' ? `New task on ${dayLabel(sel.key)}` : 'New task without a date'}
                placeholder={sel.kind === 'day' ? 'New task on this day' : 'New task without a date'}
                autoComplete="off"
                enterKeyHint="done"
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    submit();
                  } else if (e.key === 'Escape') setDraft('');
                }}
                onBlur={submit}
                className="min-h-11 min-w-0 flex-1 rounded-lg bg-transparent px-1.5 text-[15px] text-neutral-900 placeholder:font-medium placeholder:text-neutral-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
              />
            </li>
          </ul>

          {sel.kind === 'day' && dayDone.length > 0 && (
            <div className="border-t border-neutral-100">
              <h3 className="px-4 pt-3 text-sm font-medium text-neutral-700">Completed</h3>
              <ul aria-label="Completed on this day" className="divide-y divide-neutral-100">
                {dayDone.map((e) => (
                  <TaskListRow
                    key={e.task.k}
                    item={e.task}
                    depth={0}
                    now={now}
                    ops={ops}
                    manual={false}
                    completed
                    {...rowExtras(e.task)}
                    dropMark={null}
                  />
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </aside>
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-neutral-900" aria-live="polite">
          {monthLabel(month)}
        </h2>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => onMonth(shiftMonth(month, -1))} aria-label="Previous month" className={navBtn}>
            <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12.5 4.5L7 10l5.5 5.5" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onToday}
            aria-current={isThisMonth && selKey === todayKey ? 'date' : undefined}
            className={navBtn}
          >
            Today
          </button>
          <button type="button" onClick={() => onMonth(shiftMonth(month, 1))} aria-label="Next month" className={navBtn}>
            <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M7.5 4.5L13 10l-5.5 5.5" />
            </svg>
          </button>
        </div>
      </div>

      {/* The tasks that are not here. Without this a month with few dates
          reads as a quiet month rather than as most of the work being undated. */}
      <button
        type="button"
        onClick={() => (sel?.kind === 'undated' ? onSel(null) : show({ kind: 'undated' }))}
        aria-pressed={sel?.kind === 'undated'}
        className={cn(
          'mb-3 inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
          sel?.kind === 'undated'
            ? 'border-brand-300 bg-brand-50 text-brand-800'
            : 'border-amber-300 bg-amber-50 text-amber-800 active:bg-amber-100',
        )}
      >
        <span className="font-display text-base font-bold tabular-nums">{undated.length}</span>
        <span>
          without a date<span className="hidden sm:inline">, so not on this calendar</span>
          <span className="sr-only"> (open {undated.length === 1 ? 'task' : 'tasks'}, not on this calendar)</span>
        </span>
      </button>

      {dragging && (
        <p role="status" className="mb-3 text-sm text-neutral-700">
          Drop it on a day to date it. Days that have already passed cannot be chosen.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div>
          <div role="group" aria-label={`${monthLabel(month)}, Monday first`} className="overflow-hidden rounded-xl border border-neutral-200">
            <div aria-hidden="true" className="grid grid-cols-7 border-b border-neutral-200 bg-neutral-50">
              {WEEKDAYS.map((d) => (
                <div key={d} className="py-2 text-center text-xs font-semibold uppercase tracking-wide text-neutral-700">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-px bg-neutral-200">
              {weeks.flat().map((k) => renderCell(k))}
            </div>
          </div>
        </div>
        <div className="lg:sticky lg:top-4">{panel}</div>
      </div>
    </div>
  );
}

// What the calendar needs from a task to date it somewhere new.
export function movedDue(t: Pick<ListTask, 'dueAt' | 'allDay'>, dayKey: string) {
  const time = t.dueAt && !t.allDay ? luxTimePart(new Date(t.dueAt)) : null;
  const at = luxWallClockToInstant(dayKey, time);
  return at ? { dueAt: at.toISOString(), dueTime: time } : null;
}
