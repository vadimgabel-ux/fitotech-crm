'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { fmtDateShortLux } from '@/lib/date';
import { dueLine } from '@/lib/task-views';
import type { Item, Ops } from './list-model';

// One row of the list, which is also its editor.
//
//   circle        — tap once to finish; tap again within a moment to take it back
//   title         — a text field: Enter or leaving it saves, Escape puts it back
//   second line   — only what exists: date, person, group, who, a note
//   (i)           — opens the detail panel; a row is fully usable by tap alone
//
// Nothing here appears on hover. The grip on the left is for a mouse and is not
// drawn on a phone, where the panel has Move up and Move down instead.

type Props = {
  item: Item;
  depth: 0 | 1;
  now: Date;
  ops: Ops;
  /** Name of the group, when the list is not already inside it. */
  groupName?: string | null;
  /** The task this is a step of, when it is shown away from it. */
  stepOf?: string | null;
  /** Ordered by hand, so it can be dragged, nested and moved. */
  manual: boolean;
  completed?: boolean;
  dropMark: 'before' | 'after' | null;
};

export function TaskListRow({ item, depth, now, ops, groupName, stepOf, manual, completed, dropMark }: Props) {
  const [text, setText] = useState(item.title);
  const [focused, setFocused] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const settled = useRef(false);

  // Follow the list when the title changes under us (a rollback, the server),
  // but never while the user is typing in it.
  const shown = focused ? text : item.title;

  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [shown]);

  function commit() {
    const t = text.replace(/\s+/g, ' ').trim();
    if (!t) {
      ops.announce('A task needs a title. The old one is back.');
      return;
    }
    if (t !== item.title) ops.patch(item.k, { title: t }, { title: t });
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    const el = e.currentTarget;
    if (e.nativeEvent.isComposing) return;
    const mod = e.metaKey || e.ctrlKey;

    if (e.key === 'Enter') {
      e.preventDefault();
      settled.current = true;
      commit();
      el.blur();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      settled.current = true;
      setText(item.title);
      el.blur();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      if (e.altKey && manual && !completed) {
        e.preventDefault();
        ops.move(item.k, dir);
        return;
      }
      // A title that wraps keeps its own arrows until the caret is on the
      // line at the edge; a one-line title always hands them on.
      const atEdge =
        dir === 1 ? el.selectionEnd === el.value.length : el.selectionStart === 0;
      const oneLine = el.scrollHeight <= 48;
      if (oneLine || atEdge) {
        e.preventDefault();
        ops.focusRow(item.k, dir);
      }
    } else if (mod && manual && !completed && (e.key === ']' || e.key === '[')) {
      e.preventDefault();
      if (e.key === ']') ops.indent(item.k);
      else ops.outdent(item.k);
    }
  }

  const due = item.dueAt ? dueLine({ ...item, done: item.done && !item.lingering }, now) : null;
  const facts: React.ReactNode[] = [];
  if (completed && item.doneAt) {
    facts.push(<span key="done">Completed {fmtDateShortLux(new Date(item.doneAt))}</span>);
  } else if (due) {
    facts.push(
      <span
        key="due"
        className={cn(
          'tabular-nums',
          due.tone === 'overdue' && 'font-semibold text-red-700',
          due.tone === 'today' && 'font-semibold text-brand-700',
        )}
      >
        {due.text}
      </span>,
    );
  }
  if (item.person) {
    facts.push(
      <span key="who" className="inline-flex max-w-[12rem] items-baseline gap-1 sm:max-w-[18rem]">
        <span className="min-w-0 truncate">{item.person.name}</span>
        {item.person.others > 0 && <span className="shrink-0 tabular-nums">+{item.person.others}</span>}
      </span>,
    );
  }
  if (stepOf) facts.push(<span key="step" className="max-w-[12rem] truncate">Step of {stepOf}</span>);
  if (groupName) facts.push(<span key="grp">{groupName}</span>);
  if (item.assigneeName) facts.push(<span key="as">{item.assigneeName}</span>);
  if (item.priority > 0) facts.push(<span key="pri" className="font-medium text-neutral-800">High priority</span>);
  if (item.pinned) facts.push(<span key="pin">Pinned</span>);
  if (item.notes) facts.push(<span key="note">Note</span>);
  if (item.files > 0) facts.push(<span key="f">{item.files} file{item.files === 1 ? '' : 's'}</span>);

  const lingering = item.lingering;

  return (
    <li
      data-row-k={item.k}
      onDragOver={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const pos = e.clientY < r.top + r.height / 2 ? 'before' : 'after';
        if (ops.dragOver(item.k, pos)) e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        ops.drop();
      }}
      className={cn('relative flex items-start gap-0.5 pr-1', depth === 1 && 'pl-6 sm:pl-8')}
    >
      {dropMark && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-x-2 z-10 h-0.5 rounded bg-brand-600',
            dropMark === 'before' ? 'top-0' : 'bottom-0',
          )}
        />
      )}

      {manual && !completed && (
        <span
          draggable
          aria-hidden="true"
          title="Drag to reorder"
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', item.k);
            const li = e.currentTarget.closest('li');
            if (li) e.dataTransfer.setDragImage(li, 24, 22);
            ops.dragStart(item.k);
          }}
          onDragEnd={() => ops.dragEnd()}
          className="hidden h-11 w-5 shrink-0 cursor-grab select-none items-center justify-center text-neutral-500 md:flex"
        >
          <svg viewBox="0 0 12 20" className="h-4 w-3" fill="currentColor">
            <circle cx="3" cy="4" r="1.5" />
            <circle cx="9" cy="4" r="1.5" />
            <circle cx="3" cy="10" r="1.5" />
            <circle cx="9" cy="10" r="1.5" />
            <circle cx="3" cy="16" r="1.5" />
            <circle cx="9" cy="16" r="1.5" />
          </svg>
        </span>
      )}

      <button
        type="button"
        role="checkbox"
        aria-checked={item.done}
        aria-label={`Complete “${item.title}”`}
        onClick={() => ops.toggleDone(item.k)}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 active:bg-neutral-100"
      >
        <span
          aria-hidden="true"
          className={cn(
            'inline-flex h-6 w-6 items-center justify-center rounded-full border-2 motion-safe:transition-colors',
            item.done ? 'border-brand-700 bg-brand-700 text-white' : 'border-neutral-500 bg-white text-transparent',
          )}
        >
          <svg viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 10.5l4 4 8-9" />
          </svg>
        </span>
      </button>

      <div className="min-w-0 flex-1 pb-1.5">
        <textarea
          ref={area}
          data-nav
          data-nav-k={item.k}
          data-title-k={item.k}
          rows={1}
          value={shown}
          maxLength={300}
          aria-label="Task title"
          autoComplete="off"
          enterKeyHint="done"
          onFocus={() => {
            settled.current = false;
            setText(item.title);
            setFocused(true);
          }}
          onChange={(e) => setText(e.target.value.replace(/[\r\n]+/g, ' '))}
          onKeyDown={onKeyDown}
          onBlur={() => {
            if (!settled.current) commit();
            setFocused(false);
          }}
          className={cn(
            'block min-h-11 w-full resize-none overflow-hidden rounded-lg bg-transparent px-1.5 py-2.5 text-[15px] leading-6',
            'focus:bg-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500',
            item.done ? 'text-neutral-600 line-through' : 'font-medium text-neutral-900',
          )}
        />
        {lingering ? (
          <p className="-mt-1 px-1.5 text-xs font-medium text-neutral-700">
            Completed. Tap the circle to undo.
          </p>
        ) : (
          facts.length > 0 && (
            <p className="-mt-1 flex flex-wrap items-baseline gap-x-1.5 px-1.5 text-xs text-neutral-600">
              {facts.flatMap((f, i) => (i === 0 ? [f] : [<span key={`s${i}`} aria-hidden="true">·</span>, f]))}
            </p>
          )
        )}
        {item.err && (
          <div role="alert" className="mt-1 flex items-start gap-1 px-1.5 text-sm text-red-700">
            <span className="min-w-0 flex-1 py-1.5">{item.err}</span>
            <button
              type="button"
              onClick={() => ops.dismissError(item.k)}
              className="inline-flex h-11 shrink-0 items-center rounded-lg px-3 text-sm font-medium text-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 active:bg-red-50"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        data-details-k={item.k}
        aria-haspopup="dialog"
        aria-label={`Details for “${item.title}”`}
        onClick={() => ops.openPanel(item.k)}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 active:bg-neutral-100"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-6 w-6" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5.5" />
          <circle cx="12" cy="7.8" r="0.6" fill="currentColor" />
        </svg>
      </button>
    </li>
  );
}
