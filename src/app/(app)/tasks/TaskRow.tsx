import Link from 'next/link';
import { cn } from '@/lib/cn';
import { fmtDueDayLux, fmtTimeLux } from '@/lib/date';
import { taskPerson, type TaskPeopleData } from '@/lib/task-people';
import { isOverdueTask } from '@/lib/task-views';
import { ToggleDoneButton } from './ToggleDoneButton';

export type TaskRowData = TaskPeopleData & {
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

/** What a row needs selected: the row's own columns, plus whose task it is. */
export const TASK_ROW_SELECT = {
  id: true,
  title: true,
  notes: true,
  dueAt: true,
  allDay: true,
  done: true,
  pinned: true,
  priority: true,
  assignee: { select: { name: true } },
  client: { select: { id: true, name: true } },
  lead: { select: { id: true, name: true, venue: true } },
  contacts: {
    orderBy: { createdAt: 'asc' },
    take: 1,
    select: { contact: { select: { id: true, name: true } } },
  },
  _count: { select: { contacts: true, attachments: true, comments: true, subtasks: true } },
} as const;

// A due date reads as a word where there is a word for it, and as a date
// otherwise. An all-day task never shows a time: `dueAt` holds the start of the
// day only so one column can be sorted on, and printing its 00:00 would invent
// a time nobody typed.
export function dueLabel(dueAt: Date, allDay: boolean, now: Date) {
  const day = fmtDueDayLux(dueAt, now);
  return allDay ? day : `${day} · ${fmtTimeLux(dueAt)}`;
}

// An all-day task is overdue from the morning after its day, not from 00:00 on
// the day itself (which is what its stored instant would say).
export function isOverdue(task: { dueAt: Date | null; done: boolean; allDay?: boolean }, now: Date) {
  return isOverdueTask(task, now);
}

export function TaskRow({
  task,
  now,
  nested = false,
  hidePerson = false,
}: {
  task: TaskRowData;
  now: Date;
  nested?: boolean;
  /**
   * On a person's own page the name is the heading above the list, so the row
   * would print it twice. Anybody *else* on the task is still worth saying.
   */
  hidePerson?: boolean;
}) {
  const overdue = isOverdue(task, now);
  // Who the task is for leads the context line and is never a count: "1
  // contact" is not an answer to "who is this for" (see src/lib/task-people.ts).
  const found = taskPerson(task);
  const person = hidePerson ? null : found;
  const othersOnly = hidePerson && found && found.others > 0 ? found.others : 0;

  // Max three facts on the context line, per ui-guidelines §5 — and the person
  // above has taken one of the three, so the contact count is gone from here.
  const facts: string[] = [];
  if (task.assignee) facts.push(task.assignee.name);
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
          {/* One name, truncated rather than wrapped, so a long one cannot
              push the date off a 390 px screen. "+2" stands for everybody
              else on the task; the task page lists them. */}
          {person && (
            <span className="inline-flex max-w-[11rem] items-baseline gap-1 sm:max-w-[16rem]">
              <span
                className={cn(
                  'min-w-0 truncate font-medium',
                  task.done ? 'text-neutral-500' : 'text-neutral-700',
                )}
              >
                {person.name}
              </span>
              {person.others > 0 && (
                <span className="shrink-0 tabular-nums text-neutral-500">+{person.others}</span>
              )}
            </span>
          )}
          {othersOnly > 0 && (
            <span className="tabular-nums text-neutral-600">
              {othersOnly} other {othersOnly === 1 ? 'person' : 'people'}
            </span>
          )}
          {(person || othersOnly > 0) && <span className="text-neutral-400">·</span>}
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
