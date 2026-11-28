import Link from 'next/link';
import { cn } from '@/lib/cn';
import { fmtDueDayLux, fmtTimeLux } from '@/lib/date';
import { ToggleDoneButton } from './ToggleDoneButton';

export type TaskRowData = {
  id: string;
  title: string;
  notes: string | null;
  dueAt: Date | null;
  allDay: boolean;
  done: boolean;
  pinned: boolean;
  priority: number;
  assignee: { name: string } | null;
  _count: { contacts: number; attachments: number; comments: number; subtasks: number };
};

// A due date reads as a word where there is a word for it, and as a date
// otherwise. An all-day task never shows a time: `dueAt` holds the start of the
// day only so one column can be sorted on, and printing its 00:00 would invent
// a time nobody typed.
export function dueLabel(dueAt: Date, allDay: boolean, now: Date) {
  const day = fmtDueDayLux(dueAt, now);
  return allDay ? day : `${day} · ${fmtTimeLux(dueAt)}`;
}

export function isOverdue(task: { dueAt: Date | null; done: boolean }, now: Date) {
  return !task.done && !!task.dueAt && task.dueAt.getTime() < now.getTime();
}

export function TaskRow({
  task,
  now,
  nested = false,
}: {
  task: TaskRowData;
  now: Date;
  nested?: boolean;
}) {
  const overdue = isOverdue(task, now);

  // Max three facts on the context line, per ui-guidelines §5.
  const facts: string[] = [];
  if (task.assignee) facts.push(task.assignee.name);
  if (task._count.contacts > 0) {
    facts.push(`${task._count.contacts} contact${task._count.contacts === 1 ? '' : 's'}`);
  }
  if (task._count.attachments > 0) {
    facts.push(`${task._count.attachments} file${task._count.attachments === 1 ? '' : 's'}`);
  } else if (task._count.comments > 0) {
    facts.push(`${task._count.comments} comment${task._count.comments === 1 ? '' : 's'}`);
  }

  return (
    <li className={cn('flex items-start gap-1 pr-2', nested && 'pl-6 sm:pl-8')}>
      <ToggleDoneButton id={task.id} done={task.done} title={task.title} />
      <Link
        href={`/tasks/${task.id}`}
        className={cn(
          'flex-1 min-w-0 flex min-h-11 flex-col justify-center gap-0.5 py-2 pl-1 pr-2 rounded-lg',
          'active:bg-neutral-50 hover:bg-neutral-50',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500',
        )}
      >
        <span className="flex items-baseline gap-2">
          {task.pinned && (
            <span className="shrink-0 text-xs font-semibold text-amber-800" title="Pinned">
              Pinned
            </span>
          )}
          <span
            className={cn(
              'min-w-0 break-words',
              nested ? 'text-sm' : 'text-[15px]',
              task.done ? 'text-neutral-500 line-through' : 'font-medium text-neutral-900',
            )}
          >
            {task.title}
          </span>
          {task.priority > 0 && !task.done && (
            <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2 text-xs font-semibold text-amber-800">
              High
            </span>
          )}
        </span>

        <span className="flex flex-wrap items-baseline gap-x-2 text-xs">
          {task.dueAt && (
            <span
              className={cn(
                'tabular-nums font-medium',
                overdue ? 'text-red-800' : 'text-neutral-600',
              )}
            >
              {/* The word carries the state, not the colour (§3). */}
              {overdue ? '⚠ Overdue · ' : ''}
              {dueLabel(task.dueAt, task.allDay, now)}
            </span>
          )}
          {!task.dueAt && <span className="text-neutral-500">No date</span>}
          {facts.length > 0 && <span className="text-neutral-500">· {facts.join(' · ')}</span>}
          {task._count.subtasks > 0 && (
            <span className="text-neutral-500 tabular-nums">
              · {task._count.subtasks} subtask{task._count.subtasks === 1 ? '' : 's'}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}
