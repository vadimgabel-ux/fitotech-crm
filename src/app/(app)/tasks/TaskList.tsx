'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { MobileActionBar } from '@/components/MobilePrimaryAction';
import { cn } from '@/lib/cn';
import { luxDateInputValue, luxTimePart, luxWallClockToInstant } from '@/lib/date';
import { dayLabel, monthOfDay } from '@/lib/task-calendar';
import {
  byManualOrder,
  isOverdueTask,
  isScheduledTask,
  isTodayTask,
  luxTomorrowValue,
} from '@/lib/task-views';
import type { GroupOption, ListTask, Res, TaskApi, UpdatePatch, UserOption } from './list-data';
import { toItem, type Item, type Ops } from './list-model';
import { TaskCalendar, movedDue, type Sel } from './TaskCalendar';
import { TaskListRow } from './TaskListRow';
import { TaskPanel } from './TaskPanel';

// The task list, as an editor.
//
// Everything on screen is the browser's own copy of the tasks (`items`). A tap
// or a keystroke changes that copy at once and sends the write to the server
// behind it; when the server answers, its row replaces ours, and when it
// refuses, the old value is put back and the reason is written on the row.
// Writes to one task go one at a time and in the order they were made, so a
// quick tap-and-tap-again can never arrive back to front.

const GRACE_MS = 3000;
const NET = 'No answer from the server. Check your connection and try again.';
const STALE =
  'This page was open while the app was updated, so the server no longer knows what it is asking for. Reload and it will work.';

/**
 * A deploy gives every server action a new id, and a page that was already
 * open keeps asking for the old one — Next answers "Failed to find Server
 * Action". It looks exactly like a network failure to the browser, so without
 * this the message sends somebody to check their wifi when the fix is a
 * reload. Seen for real: a task typed on a phone minutes after a deploy.
 */
function failureText(e: unknown): string {
  const m = e instanceof Error ? e.message : '';
  return /Failed to find Server Action|older or newer deployment/i.test(m) ? STALE : m || NET;
}
const DRAFT = '__draft';

type Notice = { id: number; text: string; retry?: () => void };
type Mark = { k: string; pos: 'before' | 'after' };

type Props = {
  api: TaskApi;
  tasks: ListTask[];
  doneTotal: number;
  groups: GroupOption[];
  users: UserOption[];
  nowIso: string;
  initialView: string;
  startDrafting: boolean;
  /** `?cal=1`: open on the calendar. */
  initialCalendar: boolean;
  /** `?m=YYYY-MM`, already checked. */
  initialMonth: string | null;
  /** `?day=YYYY-MM-DD`, already checked. */
  initialDay: string | null;
  /** `?undated=1`. */
  initialUndated: boolean;
};

const sameJson = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

export function TaskList({
  api,
  tasks,
  doneTotal,
  groups: groupsIn,
  users,
  nowIso,
  initialView,
  startDrafting,
  initialCalendar,
  initialMonth,
  initialDay,
  initialUndated,
}: Props) {
  // ── State ──────────────────────────────────────────────────────────────────
  const [items, setItemsState] = useState<Item[]>(() => tasks.map(toItem));
  const itemsRef = useRef(items);
  const setItems = useCallback((fn: (prev: Item[]) => Item[]) => {
    itemsRef.current = fn(itemsRef.current);
    setItemsState(itemsRef.current);
  }, []);

  const [groups, setGroups] = useState(groupsIn);
  const [view, setViewState] = useState(() =>
    initialView === 'today' || initialView === 'scheduled' || groupsIn.some((g) => `g:${g.id}` === initialView)
      ? initialView
      : 'all',
  );
  const [now, setNow] = useState(() => new Date(nowIso));
  const [notices, setNotices] = useState<Notice[]>([]);
  const [announcement, setAnnouncement] = useState('');
  const [panelK, setPanelK] = useState<string | null>(null);
  const [mark, setMark] = useState<Mark | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [indentDraft, setIndentDraft] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [calendar, setCalendarState] = useState(initialCalendar);
  const [month, setMonthState] = useState(
    () => initialMonth ?? (initialDay ? monthOfDay(initialDay) : luxDateInputValue(new Date(nowIso)).slice(0, 7)),
  );
  const [sel, setSelState] = useState<Sel>(() =>
    initialUndated
      ? { kind: 'undated' }
      : initialDay
        ? { kind: 'day', key: initialDay }
        : initialCalendar && !initialMonth
          ? { kind: 'day', key: luxDateInputValue(new Date(nowIso)) }
          : null,
  );
  const [focusAdd, setFocusAdd] = useState(0);
  const [moved, setMoved] = useState<{ text: string; undo: () => void } | null>(null);

  const draftRef = useRef('');
  const draftEl = useRef<HTMLInputElement>(null);
  const listEl = useRef<HTMLUListElement>(null);
  const noticeSeq = useRef(0);
  const tmpSeq = useRef(0);
  const nowRef = useRef(now);
  nowRef.current = now;
  const viewRef = useRef(view);
  viewRef.current = view;

  const chains = useRef(new Map<string, Promise<unknown>>());
  const pending = useRef(new Map<string, number>());
  const creating = useRef(new Map<string, Promise<string>>());
  const timers = useRef(new Map<string, number>());
  const drag = useRef<string | null>(null);
  const dropTarget = useRef<Mark | null>(null);

  const groupsById = useMemo(() => new Map(groups.map((g) => [g.id, g.name])), [groups]);

  // The clock moves on by itself, so "Today" and "Overdue" are right at
  // midnight and when the tab wakes up on a phone.
  useEffect(() => {
    const tick = () => setNow(new Date());
    const t = window.setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  // Leaving with a write still in flight loses it; say so.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      const busy = [...pending.current.values()].some((n) => n > 0) || creating.current.size > 0;
      if (busy) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  useEffect(() => {
    const t = timers.current;
    return () => t.forEach((id) => window.clearTimeout(id));
  }, []);

  useEffect(() => {
    if (startDrafting) draftEl.current?.focus({ preventScroll: true });
  }, [startDrafting]);

  // ── Small helpers ──────────────────────────────────────────────────────────
  const get = (k: string) => itemsRef.current.find((i) => i.k === k);
  const byId = (id: string) => itemsRef.current.find((i) => i.id === id);
  const say = (text: string) => setAnnouncement((a) => (a === text ? `${text}​` : text));

  const update = useCallback(
    (k: string, patch: Partial<Item>) =>
      setItems((prev) => prev.map((i) => (i.k === k ? { ...i, ...patch } : i))),
    [setItems],
  );

  const addNotice = (text: string, retry?: () => void) => {
    const id = ++noticeSeq.current;
    setNotices((n) => [...n, { id, text, retry }]);
    say(text);
  };

  async function call<T extends object>(fn: () => Promise<Res<T>>): Promise<Res<T>> {
    try {
      return await fn();
    } catch (e) {
      return { ok: false, error: failureText(e) };
    }
  }

  /** The server's id for a row, waiting for it to be created if it is still being. */
  const resolveId = useCallback(async (k: string): Promise<string> => {
    const c = creating.current.get(k);
    if (c) return c;
    const it = itemsRef.current.find((i) => i.k === k);
    if (!it) throw new Error('This task is no longer on the list.');
    return it.id;
  }, []);

  /** Run one write for a row, after the writes already queued for it. */
  function enqueue<T>(k: string, fn: (id: string) => Promise<T>): Promise<T> {
    pending.current.set(k, (pending.current.get(k) ?? 0) + 1);
    const prev = chains.current.get(k) ?? Promise.resolve();
    const run = prev.then(async () => {
      try {
        return await fn(k.startsWith('__') ? k : await resolveId(k));
      } finally {
        pending.current.set(k, (pending.current.get(k) ?? 1) - 1);
      }
    });
    chains.current.set(k, run.catch(() => undefined));
    return run;
  }

  // ── Which rows are on screen ───────────────────────────────────────────────
  const groupId = view.startsWith('g:') ? view.slice(2) : null;
  const manual = view === 'all' || groupId !== null;

  // The filter in force. The calendar uses it as the list does, so the two
  // always show the same tasks.
  const inView = useCallback(
    (i: Item) => {
      const live = { ...i, done: false };
      if (view === 'today') return isTodayTask(live, now);
      if (view === 'scheduled') return isScheduledTask(live, now);
      if (groupId) return i.groupId === groupId;
      return true;
    },
    [view, groupId, now],
  );

  const layout = useMemo(() => {
    const shown = items.filter((i) => !i.done || i.lingering);
    const visible = shown.filter(inView);
    if (!manual) {
      const flat = [...visible].sort((a, b) => {
        const at = a.dueAt ? new Date(a.dueAt).getTime() : Infinity;
        const bt = b.dueAt ? new Date(b.dueAt).getTime() : Infinity;
        return at - bt || byManualOrder(a, b);
      });
      return { rows: flat.map((item) => ({ item, depth: 0 as const })) };
    }
    const ids = new Set(visible.map((i) => i.id));
    const kids = new Map<string, Item[]>();
    for (const i of visible) {
      if (i.parentId && ids.has(i.parentId)) {
        const l = kids.get(i.parentId) ?? [];
        l.push(i);
        kids.set(i.parentId, l);
      }
    }
    // A step whose task is not on this list (finished, or in another group)
    // still has to be somewhere, or it vanishes from the list it was made in.
    const top = visible.filter((i) => !i.parentId || !ids.has(i.parentId)).sort(byManualOrder);
    const rows: { item: Item; depth: 0 | 1 }[] = [];
    for (const t of top) {
      rows.push({ item: t, depth: 0 });
      for (const c of (kids.get(t.id) ?? []).sort(byManualOrder)) rows.push({ item: c, depth: 1 });
    }
    return { rows };
  }, [items, inView, manual]);

  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const open = items.filter((i) => !i.done);
  const counts = {
    today: open.filter((i) => isTodayTask(i, now)).length,
    scheduled: open.filter((i) => isScheduledTask(i, now)).length,
    all: open.length,
  };
  const overdue = open.filter((i) => isOverdueTask(i, now)).length;
  const completed = useMemo(
    () =>
      items
        .filter((i) => i.done && !i.lingering)
        .sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? '')),
    [items],
  );
  const loadedDone = useRef(tasks.filter((t) => t.done).length).current;
  const completedCount = completed.length + Math.max(0, doneTotal - loadedDone);

  // The address always says where the page is, so a reload or a shared link
  // lands on the same filter, layout, month and day.
  function writeUrl(v: string, cal: boolean, m: string, s: Sel) {
    const q = new URLSearchParams();
    if (v.startsWith('g:')) q.set('group', v.slice(2));
    else if (v !== 'all') q.set('view', v);
    if (cal) {
      q.set('cal', '1');
      if (m !== luxDateInputValue(nowRef.current).slice(0, 7)) q.set('m', m);
      if (s?.kind === 'day') q.set('day', s.key);
      if (s?.kind === 'undated') q.set('undated', '1');
    }
    const str = q.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${str ? `?${str}` : ''}`);
  }

  function setView(v: string) {
    setViewState(v);
    writeUrl(v, calendar, month, sel);
  }

  function setCalendar(on: boolean) {
    setCalendarState(on);
    setMoved(null);
    writeUrl(view, on, month, sel);
  }

  function setMonth(m: string) {
    setMonthState(m);
    // Leave an open day behind when the month changes under it.
    const next = sel?.kind === 'day' && monthOfDay(sel.key) !== m ? null : sel;
    setSelState(next);
    writeUrl(view, calendar, m, next);
  }

  function setSel(next: Sel) {
    setSelState(next);
    setMoved(null);
    writeUrl(view, calendar, month, next);
  }

  function goToday() {
    const key = luxDateInputValue(nowRef.current);
    const m = key.slice(0, 7);
    setMonthState(m);
    setSelState({ kind: 'day', key });
    writeUrl(view, calendar, m, { kind: 'day', key });
  }

  // ── Completing ────────────────────────────────────────────────────────────
  function toggleDone(k: string) {
    const it = get(k);
    if (!it) return;
    const next = !it.done;
    const stamp = new Date().toISOString();
    const timerKey = `done:${k}`;
    window.clearTimeout(timers.current.get(timerKey));

    // Steps finished together with their task come back together with it: the
    // ones that share its finishing time.
    const kids = itemsRef.current.filter((c) =>
      next ? c.parentId === it.id && !c.done : c.parentId === it.id && c.done && it.doneAt !== null && c.doneAt === it.doneAt,
    );
    const kidKeys = kids.map((c) => c.k);
    const before = { done: it.done, doneAt: it.doneAt, lingering: it.lingering };

    setItems((prev) =>
      prev.map((i) =>
        i.k === k
          ? { ...i, done: next, doneAt: next ? stamp : null, lingering: next, err: null }
          : kidKeys.includes(i.k)
            ? { ...i, done: next, doneAt: next ? stamp : null, lingering: next }
            : i,
      ),
    );
    say(next ? `Completed “${it.title}”. Tap the circle to undo.` : `“${it.title}” is open again.`);

    if (next) {
      timers.current.set(
        timerKey,
        window.setTimeout(() => {
          timers.current.delete(timerKey);
          setItems((prev) =>
            prev.map((i) => (i.k === k || kidKeys.includes(i.k) ? { ...i, lingering: false } : i)),
          );
        }, GRACE_MS),
      );
    }

    enqueue(k, (id) => call(() => api.setDone(id, next))).then((res) => {
      if (res.ok) {
        // Steps finished or reopened along with it, as the server counted them.
        setItems((prev) =>
          prev.map((i) => {
            if (i.k === k) return { ...i, doneAt: res.doneAt };
            if (res.childIds.includes(i.id)) return { ...i, done: next, doneAt: res.doneAt };
            return i;
          }),
        );
        return;
      }
      const now_ = get(k);
      if (!now_ || now_.done !== next) return; // a later tap already decided
      window.clearTimeout(timers.current.get(timerKey));
      timers.current.delete(timerKey);
      setItems((prev) =>
        prev.map((i) =>
          i.k === k
            ? { ...i, ...before, err: `Not saved: it is ${next ? 'open' : 'completed'} again. ${res.error}` }
            : kidKeys.includes(i.k)
              ? { ...i, done: !next, lingering: false }
              : i,
        ),
      );
    }).catch((e: unknown) => {
      update(k, { done: before.done, doneAt: before.doneAt, lingering: false, err: `Not saved. ${failureText(e)}` });
    });
  }

  // ── Editing a field ───────────────────────────────────────────────────────
  function patch(k: string, local: Partial<ListTask>, server: UpdatePatch) {
    const it = get(k);
    if (!it) return;
    const keys = Object.keys(local) as (keyof ListTask)[];
    const before: Partial<ListTask> = {};
    for (const key of keys) (before as Record<string, unknown>)[key] = it[key];
    update(k, { ...local, err: null });

    const undo = (reason: string) => {
      const cur = get(k);
      if (!cur) return;
      const back: Partial<ListTask> = {};
      // Only the fields nobody has changed again since: a later edit stands.
      for (const key of keys) {
        if (sameJson(cur[key], local[key])) (back as Record<string, unknown>)[key] = before[key];
      }
      update(k, { ...back, err: `Not saved, and put back as it was. ${reason}` });
    };

    enqueue(k, (id) => call(() => api.update(id, server)))
      .then((res) => {
        if (!res.ok) return undo(res.error);
        if (res.group) {
          const g = res.group;
          setGroups((gs) => (gs.some((x) => x.id === g.id) ? gs : [...gs, g].sort((a, b) => a.name.localeCompare(b.name))));
        }
        if ((pending.current.get(k) ?? 0) === 0) {
          const t = res.task;
          update(k, {
            ...t,
            // The row's own flags belong to the browser, not the server.
            done: get(k)?.done ?? t.done,
            doneAt: get(k)?.doneAt ?? t.doneAt,
            err: null,
          });
        }
      })
      .catch((e: unknown) => undo(failureText(e)));
  }

  // ── Adding ────────────────────────────────────────────────────────────────
  function addTask(text: string, parentK: string | null, dueOverride?: string | null) {
    const parent = parentK ? get(parentK) : undefined;
    const cur = viewRef.current;
    const k = `tmp-${++tmpSeq.current}`;
    const siblings = itemsRef.current.filter((i) => (parent ? i.parentId === parent.id : !i.parentId));
    const sortOrder = Math.max(0, ...siblings.map((s) => s.sortOrder)) + 1;
    const gid = parent ? parent.groupId : cur.startsWith('g:') ? cur.slice(2) : null;
    const dueDate = parent
      ? null
      : dueOverride !== undefined
        ? dueOverride
        : cur === 'today'
        ? luxDateInputValue(nowRef.current)
        : cur === 'scheduled'
          ? luxTomorrowValue(nowRef.current)
          : null;
    const dueAt = dueDate ? luxWallClockToInstant(dueDate)?.toISOString() ?? null : null;

    const item: Item = {
      id: k, k, title: text, notes: null, dueAt, dueEndAt: null, allDay: !!dueAt, done: false, doneAt: null,
      priority: 0, pinned: false, sortOrder, createdAt: new Date().toISOString(),
      parentId: parent ? parent.id : null, groupId: gid, assigneeId: null, assigneeName: null,
      person: null, files: 0, comments: 0, err: null, lingering: false,
    };
    setItems((prev) => [...prev, item]);
    say(`Added “${text}”.`);

    const p = (async () => {
      const parentId = parent ? await resolveId(parent.k) : null;
      const res = await call(() => api.create({ title: text, parentId, groupId: parent ? null : gid, dueDate }));
      if (!res.ok) throw new Error(res.error);
      const t = res.task;
      setItems((prev) =>
        prev.map((i) =>
          i.k === k
            ? { ...i, id: t.id, sortOrder: t.sortOrder, createdAt: t.createdAt, groupId: t.groupId, parentId: t.parentId }
            : i.parentId === k
              ? { ...i, parentId: t.id }
              : i,
        ),
      );
      return t.id;
    })();
    creating.current.set(k, p);
    p.then(
      () => creating.current.delete(k),
      (e: unknown) => {
        creating.current.delete(k);
        setItems((prev) => prev.filter((i) => i.k !== k));
        const why = failureText(e);
        addNotice(`“${text}” was not added. ${why}`, () => addTask(text, parent && get(parent.k) ? parent.k : null, dueOverride));
      },
    );
  }

  // ── The add row ───────────────────────────────────────────────────────────
  const topRows = layout.rows.filter((r) => r.depth === 0 && !r.item.parentId);
  const lastTop = manual && topRows.length ? topRows[topRows.length - 1].item : null;

  function submitDraft() {
    const t = draftRef.current.replace(/\s+/g, ' ').trim();
    draftRef.current = '';
    setDraftText('');
    if (!t) return false;
    addTask(t, indentDraft && lastTop ? lastTop.k : null);
    // Keep the new row in sight above the cursor, so several can be typed in a row.
    window.requestAnimationFrame(() => draftEl.current?.scrollIntoView({ block: 'nearest' }));
    return true;
  }

  function openDraft() {
    if (calendar) {
      // The calendar's add field lives in the open day, so open one.
      if (!sel) goToday();
      window.requestAnimationFrame(() => setFocusAdd((n) => n + 1));
      return;
    }
    draftEl.current?.focus();
    draftEl.current?.scrollIntoView({ block: 'center' });
  }

  // ── Dating a task from the calendar ───────────────────────────────────────
  function moveToDay(k: string, dayKey: string) {
    const it = get(k);
    if (!it || it.done) return;
    const due = movedDue(it, dayKey);
    if (!due) return;
    if (dayKey < luxDateInputValue(nowRef.current)) {
      say('That day has already passed. Open the task to give it an earlier date.');
      return;
    }
    if (luxDateInputValue(new Date(it.dueAt ?? 0)) === dayKey) return;
    const was = { dueAt: it.dueAt, allDay: it.allDay };
    const wasDate = it.dueAt ? luxDateInputValue(new Date(it.dueAt)) : null;
    const wasTime = it.dueAt && !it.allDay ? luxTimePart(new Date(it.dueAt)) : null;
    patch(k, { dueAt: due.dueAt, allDay: !due.dueTime }, { dueDate: dayKey, dueTime: due.dueTime });
    const text = `“${it.title}” is now on ${dayLabel(dayKey)}.`;
    say(text);
    setMoved({
      text,
      undo: () => {
        patch(k, { dueAt: was.dueAt, allDay: was.allDay }, { dueDate: wasDate, dueTime: wasTime });
        setMoved(null);
        say(`“${it.title}” is back on its old day.`);
      },
    });
  }

  function onDraftKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!submitDraft()) e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (draftRef.current) {
        draftRef.current = '';
        setDraftText('');
      } else e.currentTarget.blur();
    } else if (e.key === 'Tab' && !e.shiftKey) {
      if (manual && lastTop && !indentDraft) {
        e.preventDefault();
        setIndentDraft(true);
        say(`Nested under “${lastTop.title}”.`);
      }
    } else if (e.key === 'Tab' && e.shiftKey) {
      if (indentDraft) {
        e.preventDefault();
        setIndentDraft(false);
        say('Back to a task of its own.');
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      focusRow(DRAFT, -1);
    }
  }

  // ── Keyboard between rows ─────────────────────────────────────────────────
  function focusRow(k: string, dir: -1 | 1) {
    const stops = Array.from(listEl.current?.querySelectorAll<HTMLElement>('[data-nav]') ?? []);
    const i = stops.findIndex((el) => el.dataset.navK === k);
    if (i >= 0) stops[i + dir]?.focus();
  }

  // ── Order and nesting ─────────────────────────────────────────────────────
  const shownTop = () =>
    itemsRef.current.filter((i) => (!i.done || i.lingering) && !i.parentId).sort(byManualOrder);
  const shownKids = (parentId: string) =>
    itemsRef.current
      .filter((i) => (!i.done || i.lingering) && i.parentId === parentId)
      .sort(byManualOrder);
  const resolveMany = (ks: string[]) => Promise.all(ks.map(resolveId));

  function commitOrder(keys: string[], what = 'The new order') {
    const snapshot = new Map(keys.map((key) => [key, get(key)?.sortOrder ?? 0]));
    setItems((prev) =>
      prev.map((i) => {
        const n = keys.indexOf(i.k);
        return n >= 0 ? { ...i, sortOrder: n } : i;
      }),
    );
    enqueue('__order', async () => call(async () => api.reorder(await resolveMany(keys))))
      .then((res) => {
        if (res.ok) return;
        setItems((prev) =>
          prev.map((i) => {
            const n = keys.indexOf(i.k);
            return n >= 0 && i.sortOrder === n ? { ...i, sortOrder: snapshot.get(i.k) ?? i.sortOrder } : i;
          }),
        );
        addNotice(`${what} was not saved, so the old order is back. ${res.error}`);
      })
      .catch((e: unknown) => addNotice(`${what} was not saved. ${failureText(e)}`));
  }

  function reorderTop(newVisible: string[]) {
    const all = shownTop().map((i) => i.k);
    const vis = new Set(newVisible);
    let n = 0;
    commitOrder(all.map((key) => (vis.has(key) ? newVisible[n++] : key)));
  }

  const visibleTopKeys = () =>
    layoutRef.current.rows.filter((r) => r.depth === 0 && !r.item.parentId).map((r) => r.item.k);

  function siblingsOf(k: string): string[] {
    const it = get(k);
    if (!it) return [];
    return it.parentId ? shownKids(it.parentId).map((i) => i.k) : visibleTopKeys();
  }

  const canMove = (k: string, dir: -1 | 1) => {
    if (!manual) return false;
    const s = siblingsOf(k);
    const i = s.indexOf(k);
    return i >= 0 && i + dir >= 0 && i + dir < s.length;
  };

  function move(k: string, dir: -1 | 1) {
    if (!canMove(k, dir)) return;
    const it = get(k)!;
    const s = siblingsOf(k);
    const i = s.indexOf(k);
    [s[i], s[i + dir]] = [s[i + dir], s[i]];
    if (it.parentId) commitOrder(s);
    else reorderTop(s);
    say(`Moved “${it.title}” ${dir < 0 ? 'up' : 'down'}.`);
    window.requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(`[data-title-k="${k}"]`)?.focus({ preventScroll: false }),
    );
  }

  const prevTop = (k: string) => {
    const keys = visibleTopKeys();
    const i = keys.indexOf(k);
    return i > 0 ? get(keys[i - 1]) : undefined;
  };

  function hasShownKids(it: Item) {
    return itemsRef.current.some((c) => c.parentId === it.id && (!c.done || c.lingering));
  }

  const canIndent = (k: string) => {
    const it = get(k);
    return !!it && manual && !it.parentId && !!prevTop(k) && !hasShownKids(it);
  };

  function reparent(k: string, newParent: Item | null) {
    const it = get(k);
    if (!it) return;
    const before = { parentId: it.parentId, groupId: it.groupId, sortOrder: it.sortOrder };

    // The level it lands in, in order: a step goes to the end of its task's
    // steps; a task that is stepping out goes right after the one it left.
    let order: string[];
    if (newParent) {
      order = [...shownKids(newParent.id).filter((c) => c.k !== k).map((c) => c.k), k];
    } else {
      const all = shownTop().map((i) => i.k).filter((key) => key !== k);
      const from = it.parentId ? byId(it.parentId) : undefined;
      const at = from ? all.indexOf(from.k) + 1 : all.length;
      order = [...all.slice(0, at), k, ...all.slice(at)];
    }
    const snapshot = new Map(order.map((key) => [key, get(key)?.sortOrder ?? 0]));
    setItems((prev) =>
      prev.map((i) => {
        const n = order.indexOf(i.k);
        if (i.k === k) {
          return { ...i, parentId: newParent ? newParent.id : null, groupId: newParent ? newParent.groupId : i.groupId, sortOrder: n, err: null };
        }
        return n >= 0 ? { ...i, sortOrder: n } : i;
      }),
    );
    say(newParent ? `“${it.title}” is now a step of “${newParent.title}”.` : `“${it.title}” is a task of its own.`);

    enqueue(k, async (id) =>
      call(async () => api.setParent(id, newParent ? await resolveId(newParent.k) : null, await resolveMany(order))),
    )
      .then((res) => {
        if (res.ok) {
          update(k, { parentId: res.task.parentId, groupId: res.task.groupId });
          return;
        }
        setItems((prev) =>
          prev.map((i) =>
            i.k === k
              ? { ...i, ...before, err: `Not saved, and put back as it was. ${res.error}` }
              : order.includes(i.k)
                ? { ...i, sortOrder: snapshot.get(i.k) ?? i.sortOrder }
                : i,
          ),
        );
      })
      .catch((e: unknown) => update(k, { ...before, err: `Not saved, and put back as it was. ${failureText(e)}` }));
  }

  function indent(k: string) {
    const it = get(k);
    if (!it || it.parentId) return;
    const prev = prevTop(k);
    if (!prev) return say('There is no task above to nest it under.');
    if (hasShownKids(it)) {
      return update(k, { err: 'A task that has steps of its own cannot become a step.' });
    }
    reparent(k, prev);
  }

  function outdent(k: string) {
    const it = get(k);
    if (it?.parentId) reparent(k, null);
  }

  // ── Drag, with a mouse ────────────────────────────────────────────────────
  function dragOver(k: string, pos: 'before' | 'after'): boolean {
    const srcK = drag.current;
    if (!srcK || !manual) return false;
    const src = get(srcK);
    const target = get(k);
    if (!src || !target || src.k === target.k) return false;
    let m: Mark;
    let t: Mark;
    if (src.parentId) {
      // A step moves among its own task's steps.
      if (target.parentId !== src.parentId) return false;
      m = t = { k, pos };
    } else if (target.parentId) {
      // Over a step while dragging a task: the line goes round the whole block.
      const parent = byId(target.parentId);
      if (!parent || parent.k === src.k) return false;
      t = { k: parent.k, pos };
      m = pos === 'before' ? t : { k: shownKids(parent.id).slice(-1)[0]?.k ?? parent.k, pos: 'after' };
    } else {
      m = t = { k, pos };
    }
    dropTarget.current = t;
    setMark((cur) => (cur && cur.k === m.k && cur.pos === m.pos ? cur : m));
    return true;
  }

  function drop() {
    const srcK = drag.current;
    const t = dropTarget.current;
    drag.current = null;
    dropTarget.current = null;
    setMark(null);
    const src = srcK ? get(srcK) : undefined;
    if (!src || !t) return;
    const base = (src.parentId ? shownKids(src.parentId).map((i) => i.k) : visibleTopKeys()).filter((x) => x !== src.k);
    const at = base.indexOf(t.k);
    if (at < 0) return;
    base.splice(t.pos === 'before' ? at : at + 1, 0, src.k);
    if (src.parentId) commitOrder(base);
    else reorderTop(base);
    say(`Moved “${src.title}”.`);
  }

  // ── Delete, and the two small panel edits ─────────────────────────────────
  async function removeItem(k: string): Promise<string | null> {
    const it = get(k);
    if (!it) return null;
    const res = await enqueue(k, (id) => call(() => api.remove(id))).catch((e: unknown) => ({ ok: false as const, error: failureText(e) }));
    if (!res.ok) return res.error;
    setPanelK(null);
    setItems((prev) => prev.filter((i) => i.k !== k && i.parentId !== it.id));
    say(`Deleted “${it.title}”.`);
    return null;
  }

  const ops: Ops = {
    toggleDone,
    patch,
    openPanel: (k) => setPanelK(k),
    dismissError: (k) => update(k, { err: null }),
    announce: say,
    move,
    indent,
    outdent,
    focusRow,
    canMove,
    canIndent,
    dragStart: (k) => {
      drag.current = k;
    },
    dragEnd: () => {
      drag.current = null;
      dropTarget.current = null;
      setMark(null);
    },
    dragOver,
    drop,
  };

  // ── Rendering ─────────────────────────────────────────────────────────────
  const viewTitle =
    view === 'today' ? 'Today' : view === 'scheduled' ? 'Scheduled' : groupId ? groupsById.get(groupId) ?? 'Group' : 'All';
  const viewCount = layout.rows.filter((r) => !r.item.done).length;
  const panelItem = panelK ? get(panelK) : undefined;

  const tile = (key: string, label: string, n: number) => (
    <button
      key={key}
      type="button"
      aria-current={view === key ? 'page' : undefined}
      onClick={() => setView(key)}
      className={cn(
        'flex min-h-[4.5rem] flex-col items-start justify-between rounded-2xl border p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
        view === key
          ? 'border-brand-300 bg-brand-50 text-brand-800'
          : 'border-neutral-200 bg-white text-neutral-900 active:bg-neutral-50',
      )}
    >
      <span className="text-sm font-medium">{label}</span>
      <span className="font-display text-2xl font-bold leading-none tabular-nums">{n}</span>
    </button>
  );

  const empty =
    view === 'today'
      ? ['Nothing is due today.', 'Tasks dated today, and anything overdue, show up here. A task you add here is dated today.']
      : view === 'scheduled'
        ? ['Nothing is scheduled.', 'A task with a later date shows up here. A task you add here is dated tomorrow.']
        : groupId
          ? [`No open tasks in ${viewTitle}.`, 'A task you add here goes into this group.']
          : completedCount > 0
            ? ['Everything is done.', 'Type a title in the row below and press Enter to add the next one.']
            : ['No tasks yet.', 'This is the office to-do list. Type a title in the row below and press Enter.'];

  return (
    <div>
      <PageHeader
        title="Tasks"
        subtitle={`${counts.all} open${overdue > 0 ? ` · ${overdue} overdue` : ''} · ${completedCount} completed`}
        actions={
          <Button className="hidden md:inline-flex" onClick={openDraft}>
            New task
          </Button>
        }
      />

      <nav aria-label="Task views" className="mb-5">
        <div className="grid grid-cols-3 gap-2">
          {tile('today', 'Today', counts.today)}
          {tile('scheduled', 'Scheduled', counts.scheduled)}
          {tile('all', 'All', counts.all)}
        </div>
        {groups.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {groups.map((g) => {
              const key = `g:${g.id}`;
              const n = open.filter((i) => i.groupId === g.id).length;
              return (
                <button
                  key={g.id}
                  type="button"
                  aria-current={view === key ? 'page' : undefined}
                  onClick={() => setView(key)}
                  className={cn(
                    'inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                    view === key
                      ? 'border-brand-300 bg-brand-50 text-brand-800'
                      : 'border-neutral-200 bg-white text-neutral-800 active:bg-neutral-50',
                  )}
                >
                  <span className="truncate">{g.name}</span>
                  <span className="tabular-nums text-neutral-600">{n}</span>
                </button>
              );
            })}
          </div>
        )}
      </nav>

      <div role="group" aria-label="Layout" className="mb-5 inline-flex rounded-xl border border-neutral-300 bg-white p-0.5">
        {[
          [false, 'List'],
          [true, 'Calendar'],
        ].map(([on, label]) => (
          <button
            key={String(label)}
            type="button"
            aria-pressed={calendar === on}
            onClick={() => setCalendar(on as boolean)}
            className={cn(
              'inline-flex min-h-11 min-w-[6.5rem] items-center justify-center rounded-[0.65rem] px-4 text-[15px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1',
              calendar === on ? 'bg-brand-700 text-white' : 'text-neutral-800 active:bg-neutral-100',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {calendar && (
        <>
          {moved && (
            <div role="status" className="mb-3 flex flex-wrap items-center gap-x-2 rounded-lg border border-neutral-200 bg-neutral-50 pl-3 text-sm text-neutral-900">
              <span className="min-w-0 flex-1 py-2">{moved.text}</span>
              <button
                type="button"
                onClick={moved.undo}
                className="inline-flex h-11 items-center rounded-lg px-3 font-semibold text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                Undo
              </button>
              <button
                type="button"
                onClick={() => setMoved(null)}
                className="inline-flex h-11 items-center rounded-lg px-3 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                Dismiss
              </button>
            </div>
          )}
          <div aria-live="assertive">
            {notices.map((n) => (
              <div key={n.id} role="alert" className="mb-3 flex flex-wrap items-center gap-x-2 rounded-lg border border-red-200 bg-red-50 pl-3 text-sm text-red-800">
                <span className="min-w-0 flex-1 py-2">{n.text}</span>
                <button
                  type="button"
                  onClick={() => setNotices((l) => l.filter((x) => x.id !== n.id))}
                  className="inline-flex h-11 items-center rounded-lg px-3 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                >
                  Dismiss
                </button>
              </div>
            ))}
          </div>
          <TaskCalendar
            items={items.filter(inView)}
            undated={items.filter((i) => (!i.done || i.lingering) && !i.dueAt && (!groupId || i.groupId === groupId))}
            now={now}
            ops={ops}
            month={month}
            sel={sel}
            onMonth={setMonth}
            onSel={setSel}
            onToday={goToday}
            onAdd={(t, due) => addTask(t, null, due)}
            onMoveTo={moveToDay}
            rowExtras={(item) => ({
              groupName: !groupId && item.groupId ? groupsById.get(item.groupId) ?? null : null,
              stepOf: item.parentId ? byId(item.parentId)?.title ?? null : null,
            })}
            focusAdd={focusAdd}
            filterName={viewTitle}
          />
        </>
      )}

      {!calendar && (
      <Card className="overflow-hidden">
        <div className="flex items-baseline justify-between gap-3 px-4 pt-4">
          <h2 className="font-display text-lg font-semibold text-neutral-900">{viewTitle}</h2>
          <span className="text-sm tabular-nums text-neutral-600">
            {viewCount} open
            {view === 'today' && overdue > 0 && <span className="text-red-700"> · {overdue} overdue</span>}
          </span>
        </div>

        <div aria-live="assertive">
          {notices.map((n) => (
            <div key={n.id} role="alert" className="mx-4 mt-3 flex flex-wrap items-center gap-x-2 rounded-lg border border-red-200 bg-red-50 pl-3 text-sm text-red-800">
              <span className="min-w-0 flex-1 py-2">{n.text}</span>
              {/* Trying again against a build that no longer exists just fails
                  again; the only thing that helps is a reload. */}
              {n.text.includes(STALE) ? (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="inline-flex h-11 items-center rounded-lg px-3 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                >
                  Reload
                </button>
              ) : (
                n.retry && (
                  <button
                    type="button"
                    onClick={() => {
                      setNotices((l) => l.filter((x) => x.id !== n.id));
                      n.retry?.();
                    }}
                    className="inline-flex h-11 items-center rounded-lg px-3 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                  >
                    Try again
                  </button>
                )
              )}
              <button
                type="button"
                onClick={() => setNotices((l) => l.filter((x) => x.id !== n.id))}
                className="inline-flex h-11 items-center rounded-lg px-3 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
              >
                Dismiss
              </button>
            </div>
          ))}
        </div>

        {layout.rows.length === 0 && (
          <div className="px-4 pt-4 pb-1">
            <p className="font-medium text-neutral-800">{empty[0]}</p>
            <p className="mt-1 max-w-prose text-sm text-neutral-600">{empty[1]}</p>
          </div>
        )}

        <ul ref={listEl} aria-label={`${viewTitle} tasks`} className="mt-2 divide-y divide-neutral-100">
          {layout.rows.map(({ item, depth }) => (
            <TaskListRow
              key={item.k}
              item={item}
              depth={depth}
              now={now}
              ops={ops}
              manual={manual}
              groupName={!groupId && item.groupId ? groupsById.get(item.groupId) : null}
              stepOf={!manual && item.parentId ? byId(item.parentId)?.title ?? null : null}
              dropMark={mark && mark.k === item.k ? mark.pos : null}
            />
          ))}

          {/* The add row: always the last row, always a text field. Focus it and
              it is an empty row waiting for a title. */}
          <li className={cn('flex items-center gap-0.5 pr-2 focus-within:bg-neutral-50', indentDraft && 'pl-6 sm:pl-8')}>
            <span aria-hidden="true" className="inline-flex h-11 w-11 shrink-0 items-center justify-center">
              {drafting ? (
                <span className="h-6 w-6 rounded-full border-2 border-neutral-400" />
              ) : (
                <svg viewBox="0 0 20 20" className="h-5 w-5 text-brand-700" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M10 4v12M4 10h12" />
                </svg>
              )}
            </span>
            <input
              ref={draftEl}
              data-nav
              data-nav-k={DRAFT}
              type="text"
              value={draftText}
              maxLength={300}
              aria-label="New task title"
              placeholder={indentDraft ? 'New step' : 'New task'}
              autoComplete="off"
              enterKeyHint="next"
              onChange={(e) => {
                draftRef.current = e.target.value;
                setDraftText(e.target.value);
              }}
              onKeyDown={onDraftKey}
              onFocus={() => setDrafting(true)}
              onBlur={() => {
                submitDraft();
                setDrafting(false);
                setIndentDraft(false);
              }}
              className="min-h-11 min-w-0 flex-1 rounded-lg bg-transparent px-1.5 text-[15px] text-neutral-900 placeholder:font-medium placeholder:text-neutral-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
            />
          </li>
        </ul>
        {drafting && (
          <p className="hidden px-4 pb-3 text-xs text-neutral-600 md:block">
            Enter adds it and opens another · Tab nests it under the task above · Shift+Tab undoes that · Esc closes
          </p>
        )}
      </Card>
      )}

      {!calendar && completed.length > 0 && (
        <details className="group mt-6">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-3 text-sm font-medium text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="text-neutral-600 group-open:hidden">▸</span>
            <span aria-hidden="true" className="hidden text-neutral-600 group-open:inline">▾</span>
            Completed
            <span className="tabular-nums text-neutral-600">({completedCount})</span>
          </summary>
          <Card className="mt-2 overflow-hidden">
            <ul aria-label="Completed tasks" className="divide-y divide-neutral-100">
              {completed.map((item) => (
                <TaskListRow
                  key={item.k}
                  item={item}
                  depth={0}
                  now={now}
                  ops={ops}
                  manual={false}
                  completed
                  groupName={null}
                  stepOf={item.parentId ? byId(item.parentId)?.title ?? null : null}
                  dropMark={null}
                />
              ))}
            </ul>
            {completedCount > completed.length && (
              <p className="border-t border-neutral-100 px-4 py-3 text-xs text-neutral-600">
                {completed.length} shown, of {completedCount} completed.
              </p>
            )}
          </Card>
        </details>
      )}

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {panelItem && (
        <TaskPanel
          key={panelItem.k}
          item={panelItem}
          api={api}
          ops={ops}
          groups={groups}
          users={users}
          manual={manual && !calendar && !panelItem.done}
          realId={resolveId}
          onPerson={(k, person) => update(k, { person })}
          onDelete={removeItem}
          onClose={() => setPanelK(null)}
        />
      )}

      {/* Mobile: the one primary action, in the thumb zone. It steps aside
          while the keyboard is up for the add row. */}
      {(calendar || !drafting) && (
        <MobileActionBar>
          <Button size="lg" className="w-full" onClick={openDraft}>
            New task
          </Button>
        </MobileActionBar>
      )}
    </div>
  );
}
