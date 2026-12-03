'use client';

import Link from 'next/link';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { cn } from '@/lib/cn';
import { luxDateInputValue, luxTimePart, luxWallClockToInstant } from '@/lib/date';
import { luxTomorrowValue } from '@/lib/task-views';
import type {
  ContactHit,
  GroupOption,
  TaskApi,
  TaskDetail,
  UserOption,
} from './list-data';
import type { Item, Ops } from './list-model';

// The full detail of one task, over the list rather than on a page of its own.
// Every field saves as it is left — there is no Save button — and a field that
// the server refuses goes back to what it was, with the reason at the top.

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

type Props = {
  item: Item;
  api: TaskApi;
  ops: Ops;
  groups: GroupOption[];
  users: UserOption[];
  /** The list is ordered by hand, so Move up/down and nesting mean something. */
  manual: boolean;
  realId: (k: string) => Promise<string>;
  onPerson: (k: string, person: Item['person']) => void;
  onDelete: (k: string) => Promise<string | null>;
  onClose: () => void;
};

const section = 'border-t border-neutral-100 pt-4';
const quiet =
  'inline-flex min-h-11 items-center justify-center rounded-lg border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-800 active:bg-neutral-50 disabled:text-neutral-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500';

export function TaskPanel({
  item,
  api,
  ops,
  groups,
  users,
  manual,
  realId,
  onPerson,
  onDelete,
  onClose,
}: Props) {
  const uid = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState(item.title);
  const [notes, setNotes] = useState(item.notes ?? '');
  const [detail, setDetail] = useState<TaskDetail | null>(null);
  const [detailErr, setDetailErr] = useState<string | null>(null);
  const [newGroup, setNewGroup] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);
  const titleEl = useRef<HTMLInputElement>(null);

  // Keep the fields in step with the list when it changes them (a rollback,
  // the server's answer) — but not while the person is typing in one.
  useEffect(() => {
    if (document.activeElement !== titleEl.current) setTitle(item.title);
  }, [item.title]);
  const notesEl = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (document.activeElement !== notesEl.current) setNotes(item.notes ?? '');
  }, [item.notes]);

  // Load what the list does not carry: every linked person, the files.
  const loadDetail = useCallback(() => {
    setDetailErr(null);
    realId(item.k)
      .then((id) => api.detail(id))
      .then((res) => {
        if (res.ok) setDetail(res.detail);
        else setDetailErr(res.error);
      })
      .catch(() => setDetailErr('Could not load the people and files. Check your connection.'));
  }, [api, item.k, realId]);
  useEffect(loadDetail, [loadDetail]);

  // Dialog mechanics (ui-guidelines §9): focus in, Tab kept inside, Escape and
  // the backdrop close, background scroll locked, focus back to the row after.
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    titleEl.current?.focus({ preventScroll: true });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      const row = document.querySelector<HTMLElement>(`[data-details-k="${item.k}"]`);
      (row ?? back)?.focus({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onKeyDown(e: React.KeyboardEvent) {
    if (confirmDelete) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
    } else if (e.key === 'Tab' && panel.current) {
      const f = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null,
      );
      if (f.length === 0) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  // ── Fields ────────────────────────────────────────────────────────────────
  const dueDate = item.dueAt ? luxDateInputValue(new Date(item.dueAt)) : '';
  const dueTime = item.dueAt && !item.allDay ? luxTimePart(new Date(item.dueAt)) : '';

  function setDue(date: string, time: string) {
    if (!date) {
      ops.patch(item.k, { dueAt: null, allDay: false }, { dueDate: null, dueTime: null });
      return;
    }
    const at = luxWallClockToInstant(date, time || null);
    if (!at) return;
    ops.patch(item.k, { dueAt: at.toISOString(), allDay: !time }, { dueDate: date, dueTime: time || null });
  }

  function commitTitle() {
    const t = title.replace(/\s+/g, ' ').trim();
    if (!t) {
      setTitle(item.title);
      return;
    }
    if (t !== item.title) ops.patch(item.k, { title: t }, { title: t });
    setTitle(t);
  }

  function commitNotes() {
    const n = notes.trim();
    if (n === (item.notes ?? '')) return;
    ops.patch(item.k, { notes: n || null }, { notes: n || null });
  }

  function addGroup() {
    const name = (newGroup ?? '').trim();
    if (!name) {
      setNewGroup(null);
      return;
    }
    const existing = groups.find((g) => g.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      ops.patch(item.k, { groupId: existing.id }, { groupId: existing.id });
    } else {
      // The group is created by the same write that files the task under it;
      // it joins the list of groups when the server has confirmed it.
      ops.patch(item.k, {}, { newGroupName: name });
    }
    setNewGroup(null);
  }

  // ── People ────────────────────────────────────────────────────────────────
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<ContactHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [personErr, setPersonErr] = useState<string | null>(null);
  const [personBusy, setPersonBusy] = useState(false);

  useEffect(() => {
    const term = q.trim();
    if (!term) {
      setHits([]);
      return;
    }
    setSearching(true);
    const t = window.setTimeout(() => {
      realId(item.k)
        .then((id) => api.searchContacts(term, id))
        .then((res) => {
          if (res.ok) setHits(res.contacts);
          else setPersonErr(res.error);
        })
        .catch(() => setPersonErr('Could not search. Check your connection.'))
        .finally(() => setSearching(false));
    }, 250);
    return () => window.clearTimeout(t);
  }, [q, api, item.k, realId]);

  async function changeLink(kind: 'link' | 'unlink', contactId: string) {
    setPersonBusy(true);
    setPersonErr(null);
    try {
      const id = await realId(item.k);
      const res = kind === 'link' ? await api.link(id, contactId) : await api.unlink(id, contactId);
      if (res.ok) {
        setDetail((d) => (d ? { ...d, contacts: res.contacts } : d));
        onPerson(item.k, res.person);
        if (kind === 'link') {
          setQ('');
          setHits([]);
        }
      } else {
        setPersonErr(`Not saved. ${res.error}`);
      }
    } catch {
      setPersonErr('Not saved. No answer from the server. Check your connection and try again.');
    } finally {
      setPersonBusy(false);
    }
  }

  const isStep = !!item.parentId;
  const id = (s: string) => `${uid}-${s}`;

  return (
    <div className="fixed inset-0 z-50" onKeyDown={onKeyDown}>
      <div className="absolute inset-0 bg-neutral-900/40" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id('h')}
        className={cn(
          'absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-2xl bg-white shadow-xl',
          'md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[26rem] md:rounded-none md:rounded-l-2xl',
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-neutral-100 px-4 py-2">
          <h2 id={id('h')} className="font-display text-lg font-semibold text-neutral-900">
            Task details
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 min-w-11 items-center justify-center rounded-lg px-3 text-[15px] font-semibold text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 active:bg-neutral-100"
          >
            Done
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {item.err && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {item.err}{' '}
              <button
                type="button"
                onClick={() => ops.dismissError(item.k)}
                className="inline-flex min-h-11 items-center rounded px-1 font-medium underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
              >
                Dismiss
              </button>
            </p>
          )}

          <div>
            <Label htmlFor={id('title')}>Title</Label>
            <Input
              id={id('title')}
              ref={titleEl}
              value={title}
              maxLength={300}
              autoComplete="off"
              enterKeyHint="done"
              onChange={(e) => setTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitTitle();
                  e.currentTarget.blur();
                } else if (e.key === 'Escape' && title !== item.title) {
                  e.stopPropagation();
                  setTitle(item.title);
                }
              }}
            />
          </div>

          <div>
            <Button
              type="button"
              variant={item.done ? 'secondary' : 'primary'}
              className="w-full"
              onClick={() => ops.toggleDone(item.k)}
            >
              {item.done ? 'Reopen this task' : 'Mark done'}
            </Button>
          </div>

          <div className={section}>
            <Label htmlFor={id('notes')}>Notes</Label>
            <Textarea
              id={id('notes')}
              ref={notesEl}
              rows={4}
              value={notes}
              maxLength={20000}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={commitNotes}
              placeholder="Anything the next person needs to know."
            />
          </div>

          <div className={section}>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor={id('date')}>Date</Label>
                <Input
                  id={id('date')}
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDue(e.target.value, dueTime)}
                />
              </div>
              <div>
                <Label htmlFor={id('time')}>Time</Label>
                <Input
                  id={id('time')}
                  type="time"
                  value={dueTime}
                  disabled={!dueDate}
                  onChange={(e) => setDue(dueDate, e.target.value)}
                />
              </div>
            </div>
            <p className="mt-1 text-xs text-neutral-600">Leave the time empty for a whole day.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={quiet} onClick={() => setDue(luxDateInputValue(new Date()), dueTime)}>
                Today
              </button>
              <button type="button" className={quiet} onClick={() => setDue(luxTomorrowValue(new Date()), dueTime)}>
                Tomorrow
              </button>
              <button type="button" className={quiet} disabled={!dueDate} onClick={() => setDue('', '')}>
                No date
              </button>
            </div>
          </div>

          <div className={section}>
            <div className="mb-1.5 text-sm font-medium text-neutral-700">People</div>
            {detail === null && !detailErr && <p className="text-sm text-neutral-600">Loading…</p>}
            {detailErr && (
              <p role="alert" className="text-sm text-red-700">
                {detailErr}{' '}
                <button type="button" onClick={loadDetail} className="inline-flex min-h-11 items-center px-1 font-medium underline">
                  Try again
                </button>
              </p>
            )}
            {detail && (
              <>
                <ul className="divide-y divide-neutral-100">
                  {detail.client && (
                    <li className="py-1">
                      <Link
                        href={`/clients/${detail.client.id}/edit`}
                        className="flex min-h-11 flex-col justify-center rounded-lg px-1 text-[15px] font-medium text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        {detail.client.name}
                        <span className="text-xs font-normal text-neutral-600">Client</span>
                      </Link>
                    </li>
                  )}
                  {detail.lead && (
                    <li className="py-1">
                      <span className="flex min-h-11 flex-col justify-center px-1 text-[15px] font-medium text-neutral-900">
                        {detail.lead.name}
                        <span className="text-xs font-normal text-neutral-600">Archived lead</span>
                      </span>
                    </li>
                  )}
                  {detail.contacts.map((c) => (
                    <li key={c.id} className="flex items-center gap-1 py-1">
                      <Link
                        href={`/contacts/${c.id}`}
                        className="flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-lg px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        <span className="truncate text-[15px] font-medium text-brand-700">{c.name}</span>
                        {c.company && <span className="truncate text-xs text-neutral-600">{c.company}</span>}
                      </Link>
                      <button
                        type="button"
                        disabled={personBusy}
                        aria-label={`Remove ${c.name} from this task`}
                        onClick={() => changeLink('unlink', c.id)}
                        className="inline-flex h-11 shrink-0 items-center rounded-lg px-3 text-sm font-medium text-neutral-700 disabled:text-neutral-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 active:bg-neutral-100"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
                {!detail.client && !detail.lead && detail.contacts.length === 0 && (
                  <p className="text-sm text-neutral-600">Nobody yet. Search for the person this is about.</p>
                )}
                <div className="mt-2">
                  <Label htmlFor={id('person')} className="sr-only">
                    Add a person
                  </Label>
                  <Input
                    id={id('person')}
                    type="search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Add a person — type a name or company"
                    autoComplete="off"
                  />
                  {q.trim() && (
                    <ul className="mt-1 divide-y divide-neutral-100 rounded-lg border border-neutral-200">
                      {hits.map((h) => (
                        <li key={h.id}>
                          <button
                            type="button"
                            disabled={personBusy}
                            onClick={() => changeLink('link', h.id)}
                            className="flex min-h-11 w-full flex-col justify-center px-3 text-left active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                          >
                            <span className="text-[15px] font-medium text-neutral-900">{h.name}</span>
                            {h.company && <span className="text-xs text-neutral-600">{h.company}</span>}
                          </button>
                        </li>
                      ))}
                      {hits.length === 0 && (
                        <li className="px-3 py-3 text-sm text-neutral-600">
                          {searching ? 'Searching…' : 'Nobody matches. Add contacts from the Contacts page.'}
                        </li>
                      )}
                    </ul>
                  )}
                  {personErr && (
                    <p role="alert" className="mt-1 text-sm text-red-700">
                      {personErr}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          <div className={section}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor={id('group')}>Group</Label>
                {newGroup === null ? (
                  <Select
                    id={id('group')}
                    value={item.groupId ?? ''}
                    disabled={isStep}
                    onChange={(e) => {
                      if (e.target.value === '\u0001new') setNewGroup('');
                      else ops.patch(item.k, { groupId: e.target.value || null }, { groupId: e.target.value || null });
                    }}
                  >
                    <option value="">No group</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                    {!isStep && <option value={'\u0001new'}>New group…</option>}
                  </Select>
                ) : (
                  <div className="flex gap-2">
                    <Input
                      id={id('group')}
                      value={newGroup}
                      autoFocus
                      maxLength={80}
                      placeholder="Group name"
                      onChange={(e) => setNewGroup(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addGroup();
                        } else if (e.key === 'Escape') {
                          e.stopPropagation();
                          setNewGroup(null);
                        }
                      }}
                    />
                    <button type="button" className={quiet} onClick={() => addGroup()}>
                      Add
                    </button>
                  </div>
                )}
                {isStep && <p className="mt-1 text-xs text-neutral-600">A step stays in its task’s group.</p>}
              </div>
              <div>
                <Label htmlFor={id('who')}>Assigned to</Label>
                <Select
                  id={id('who')}
                  value={item.assigneeId ?? ''}
                  onChange={(e) => {
                    const v = e.target.value || null;
                    ops.patch(
                      item.k,
                      { assigneeId: v, assigneeName: users.find((u) => u.id === v)?.name ?? null },
                      { assigneeId: v },
                    );
                  }}
                >
                  <option value="">Nobody in particular</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <label className="mt-3 flex min-h-11 items-center gap-3 text-[15px] text-neutral-900">
              <input
                type="checkbox"
                checked={item.priority > 0}
                onChange={(e) => {
                  const p = e.target.checked ? 1 : 0;
                  ops.patch(item.k, { priority: p }, { priority: p });
                }}
                className="h-11 w-11 shrink-0 rounded-lg border-neutral-400 text-brand-700 focus-visible:ring-2 focus-visible:ring-brand-500"
              />
              High priority
            </label>
          </div>

          <div className={section}>
            <div className="mb-1.5 text-sm font-medium text-neutral-700">Files</div>
            {detail === null ? (
              <p className="text-sm text-neutral-600">{detailErr ? 'Could not load files.' : 'Loading…'}</p>
            ) : detail.attachments.length === 0 ? (
              <p className="text-sm text-neutral-600">No files on this task.</p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {detail.attachments.map((a) => (
                  <li key={a.id}>
                    <a
                      href={`/tasks/${item.id}/attachments/${a.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-11 items-center rounded-lg px-1 text-[15px] font-medium text-brand-700 break-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      {a.filename}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {manual && (
            <div className={section}>
              <div className="mb-1.5 text-sm font-medium text-neutral-700">Position</div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={quiet} disabled={!ops.canMove(item.k, -1)} onClick={() => ops.move(item.k, -1)}>
                  Move up
                </button>
                <button type="button" className={quiet} disabled={!ops.canMove(item.k, 1)} onClick={() => ops.move(item.k, 1)}>
                  Move down
                </button>
                {isStep ? (
                  <button type="button" className={quiet} onClick={() => ops.outdent(item.k)}>
                    Make it a task of its own
                  </button>
                ) : (
                  <button type="button" className={quiet} disabled={!ops.canIndent(item.k)} onClick={() => ops.indent(item.k)}>
                    Make it a step of the task above
                  </button>
                )}
              </div>
            </div>
          )}

          <div className={cn(section, 'flex flex-wrap items-center justify-between gap-2')}>
            <Link
              href={`/tasks/${item.id}`}
              className="inline-flex min-h-11 items-center rounded-lg px-1 text-sm font-medium text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              Open the full page
              {item.comments > 0 ? ` · ${item.comments} comment${item.comments === 1 ? '' : 's'}` : ''}
            </Link>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex min-h-11 items-center rounded-lg border border-red-200 px-4 text-sm font-medium text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 active:bg-red-50"
            >
              Delete task
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this task?"
        consequence={
          <>
            <span className="font-semibold">{item.title}</span> is removed completely, with its notes,
            comments and any steps under it. This cannot be undone. Mark it done instead to keep the
            record.
          </>
        }
        confirmLabel="Delete task"
        cancelLabel="Keep it"
        pending={deleting}
        pendingLabel="Deleting…"
        error={deleteErr}
        onCancel={() => {
          setConfirmDelete(false);
          setDeleteErr(null);
        }}
        onConfirm={async () => {
          setDeleting(true);
          const err = await onDelete(item.k);
          setDeleting(false);
          if (err) setDeleteErr(err);
          else setConfirmDelete(false);
        }}
      />
    </div>
  );
}
