import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { MobilePrimaryAction } from '@/components/MobilePrimaryAction';
import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { Label } from '@/components/ui/Label';
import { Textarea } from '@/components/ui/Textarea';
import { cn } from '@/lib/cn';
import { fmtDateLux, fmtDateTimeLux } from '@/lib/date';
import { fmtFileSize } from '@/lib/bytes';
import { storedFileStates } from '@/lib/uploads';
import { readConsent, CONSENT_META, taskSourceLabel, taskPriorityLabel } from '@/lib/office';
import { OFFICE_TASK_WHERE } from '@/lib/task-scope';
import {
  addOfficeTaskComment,
  deleteOfficeTask,
  toggleOfficeTaskDone,
  unlinkContactFromTask,
} from '../actions';
import { TaskRow, TASK_ROW_SELECT, isOverdue, type TaskRowData } from '../TaskRow';
import { LinkContactPanel } from '../LinkContactPanel';

export const dynamic = 'force-dynamic';

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <div className="mb-2 text-xs uppercase tracking-wide text-neutral-500">{children}</div>;
}

export default async function TaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const task = await prisma.task.findFirst({
    where: { id, ...OFFICE_TASK_WHERE },
    include: {
      group: { select: { id: true, name: true } },
      assignee: { select: { name: true, email: true } },
      client: { select: { id: true, name: true } },
      parent: { select: { id: true, title: true } },
      subtasks: {
        orderBy: [{ done: 'asc' }, { dueAt: 'asc' }, { sortOrder: 'asc' }],
        select: TASK_ROW_SELECT,
      },
      contacts: {
        orderBy: { createdAt: 'asc' },
        include: {
          contact: {
            select: {
              id: true,
              name: true,
              company: true,
              email: true,
              phone: true,
              notice: true,
            },
          },
        },
      },
      comments: {
        orderBy: { createdAt: 'asc' },
        include: { author: { select: { name: true } } },
      },
      attachments: { orderBy: { createdAt: 'asc' } },
    },
  });

  if (!task) notFound();

  const now = new Date();
  const overdue = isOverdue(task, now);
  const openSubtasks = task.subtasks.filter((s) => !s.done).length;

  // Candidates for the "link a contact" picker: everybody not already on this
  // task. Capped, with the cap stated where it is offered.
  const attachmentStates = await storedFileStates(task.attachments.map((a) => a.stored));
  const attachmentState = (stored: string | null) =>
    stored ? attachmentStates.get(stored) ?? 'missing' : 'unstorable';

  const linkableContacts = await prisma.contact.findMany({
    where: { tasks: { none: { taskId: task.id } } },
    orderBy: [{ name: 'asc' }],
    take: 200,
    select: { id: true, name: true, company: true },
  });

  return (
    <div className="max-w-3xl mx-auto">
      <Link
        href={task.parent ? `/tasks/${task.parent.id}` : '/tasks'}
        className="inline-flex items-center min-h-11 -ml-1 px-1 text-sm text-neutral-500 hover:text-brand-700 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        ← {task.parent ? task.parent.title : 'Tasks'}
      </Link>

      <PageHeader
        title={task.title}
        subtitle={[
          task.group?.name ?? 'No group',
          taskSourceLabel(task.source),
          `added ${fmtDateLux(task.createdAt)}`,
        ].join(' · ')}
        actions={
          <Link href={`/tasks/${task.id}/edit`} className="hidden md:inline-flex">
            <Button variant="secondary">Edit</Button>
          </Link>
        }
      />

      {/* ── State ──────────────────────────────────────────────────────── */}
      <Card className="mb-5">
        <CardBody>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold',
                task.done
                  ? 'bg-brand-50 border-brand-200 text-brand-800'
                  : overdue
                    ? 'bg-red-50 border-red-200 text-red-800'
                    : 'bg-blue-50 border-blue-200 text-blue-800',
              )}
            >
              {task.done ? 'Done' : overdue ? '⚠ Overdue' : 'Open'}
            </span>
            {task.priority > 0 && (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-800">
                {taskPriorityLabel(task.priority)} priority
              </span>
            )}
            {task.pinned && (
              <span className="inline-flex items-center rounded-full border border-neutral-200 bg-neutral-100 px-3 py-1 text-sm font-medium text-neutral-700">
                Pinned
              </span>
            )}
          </div>

          <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2 text-sm">
            <div>
              <dt className="text-neutral-500">Due</dt>
              <dd className={cn('mt-0.5 tabular-nums', overdue ? 'text-red-800 font-medium' : 'text-neutral-900')}>
                {task.dueAt ? (
                  <>
                    {task.allDay ? fmtDateLux(task.dueAt) : fmtDateTimeLux(task.dueAt)}
                    {task.allDay && <span className="text-neutral-500"> · all day</span>}
                    {task.dueEndAt && (
                      <>
                        {' → '}
                        {task.allDay ? fmtDateLux(task.dueEndAt) : fmtDateTimeLux(task.dueEndAt)}
                      </>
                    )}
                  </>
                ) : (
                  <span className="text-neutral-500">No date</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500">Assigned to</dt>
              <dd className="mt-0.5 text-neutral-900">
                {task.assignee ? task.assignee.name : <span className="text-neutral-500">Nobody in particular</span>}
              </dd>
            </div>
            {task.done && task.doneAt && (
              <div>
                <dt className="text-neutral-500">Finished</dt>
                <dd className="mt-0.5 text-neutral-900 tabular-nums">
                  {fmtDateTimeLux(task.doneAt)}
                </dd>
              </div>
            )}
            {task.reminderMinutes != null && (
              <div>
                <dt className="text-neutral-500">Reminder</dt>
                <dd className="mt-0.5 text-neutral-900 tabular-nums">
                  {task.reminderMinutes} min before
                </dd>
              </div>
            )}
            {task.recur && (
              <div>
                <dt className="text-neutral-500">Repeats</dt>
                <dd className="mt-0.5 text-neutral-900">
                  {task.recur}
                  {task.recurUntil && ` until ${fmtDateLux(task.recurUntil)}`}
                </dd>
              </div>
            )}
          </dl>

          <div className="mt-5 flex flex-col sm:flex-row gap-2">
            <form action={toggleOfficeTaskDone} className="contents">
              <input type="hidden" name="id" value={task.id} />
              <input type="hidden" name="done" value={task.done ? '0' : '1'} />
              <SubmitButton
                pendingLabel={task.done ? 'Reopening…' : 'Saving…'}
                variant={task.done ? 'secondary' : 'primary'}
                className="w-full sm:w-auto"
              >
                {task.done ? 'Reopen this task' : 'Mark done'}
              </SubmitButton>
            </form>
            {!task.parentId && (
              <Link href={`/tasks/new?parent=${task.id}`} className="w-full sm:w-auto">
                <Button variant="secondary" className="w-full">
                  Add a step
                </Button>
              </Link>
            )}
          </div>
        </CardBody>
      </Card>

      {task.notes && (
        <Card className="mb-5">
          <CardBody>
            <SectionLabel>Notes</SectionLabel>
            <p className="whitespace-pre-line text-[15px] leading-relaxed text-neutral-800 max-w-prose">
              {task.notes}
            </p>
          </CardBody>
        </Card>
      )}

      {/* ── Steps ──────────────────────────────────────────────────────── */}
      {task.subtasks.length > 0 && (
        <Card className="mb-5 overflow-hidden">
          <div className="px-4 pt-4 sm:px-6">
            <SectionLabel>
              Steps · {openSubtasks} of {task.subtasks.length} still open
            </SectionLabel>
          </div>
          <ul className="divide-y divide-neutral-100">
            {task.subtasks.map((s) => (
              <TaskRow key={s.id} task={s as TaskRowData} now={now} />
            ))}
          </ul>
        </Card>
      )}

      {/* ── People ─────────────────────────────────────────────────────── */}
      <Card className="mb-5">
        <CardBody>
          <SectionLabel>People on this task</SectionLabel>

          {/* The client it is filed under, if it was started from one. */}
          {task.client && (
            <p className="mb-2 flex flex-wrap items-center gap-x-1 text-sm text-neutral-700">
              For the client
              <Link
                href={`/clients/${task.client.id}/edit`}
                className="inline-flex min-h-11 items-center rounded px-1 font-medium text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                {task.client.name} →
              </Link>
            </p>
          )}

          {task.contacts.length === 0 ? (
            <p className="text-sm text-neutral-600 max-w-prose">
              No contact is linked yet. Link the person this task is about and their e-mail, phone
              and consent note are one tap away.
            </p>
          ) : (
            <ul className="divide-y divide-neutral-100 -mx-1">
              {task.contacts.map(({ contact }) => {
                const consent = readConsent(contact.notice);
                const meta = CONSENT_META[consent];
                return (
                  <li key={contact.id} className="py-2">
                    <div className="flex items-start gap-2">
                      <Link
                        href={`/contacts/${contact.id}`}
                        className="flex-1 min-w-0 flex min-h-11 flex-col justify-center rounded-lg px-1 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                      >
                        <span className="font-medium text-neutral-900 break-words">
                          {contact.name}
                        </span>
                        <span className="text-xs text-neutral-500 break-words">
                          {[contact.company, contact.email, contact.phone]
                            .filter(Boolean)
                            .join(' · ') || 'No company or contact details'}
                        </span>
                      </Link>
                      <form action={unlinkContactFromTask} className="shrink-0">
                        <input type="hidden" name="taskId" value={task.id} />
                        <input type="hidden" name="contactId" value={contact.id} />
                        <ConfirmSubmitButton
                          variant="ghost"
                          size="sm"
                          className="min-h-11 text-neutral-600"
                          title="Unlink this contact?"
                          consequence={
                            <>
                              <span className="font-semibold">{contact.name}</span> is removed from
                              this task. The contact itself, their details and their consent note
                              are kept — only the link goes.
                            </>
                          }
                          confirmLabel="Unlink contact"
                          cancelLabel="Keep the link"
                          pendingLabel="Unlinking…"
                        >
                          Unlink
                        </ConfirmSubmitButton>
                      </form>
                    </div>
                    {/* Consent travels with the person, wherever they appear. */}
                    {contact.notice && (
                      <p
                        className={cn(
                          'mt-1 ml-1 rounded-lg border px-2.5 py-1.5 text-xs max-w-prose',
                          meta.badge,
                        )}
                      >
                        <span className="font-semibold">{meta.label}</span> — {contact.notice}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <LinkContactPanel
            taskId={task.id}
            contacts={linkableContacts}
            total={linkableContacts.length}
          />
        </CardBody>
      </Card>

      {/* ── Files ──────────────────────────────────────────────────────── */}
      {task.attachments.length > 0 && (
        <Card className="mb-5">
          <CardBody>
            <SectionLabel>Files</SectionLabel>
            <ul className="divide-y divide-neutral-100">
              {task.attachments.map((a) => (
                <li key={a.id} className="py-3">
                  <div className="font-medium text-[15px] text-neutral-900 break-words">
                    {a.filename}
                  </div>
                  <div className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                    {[a.mime, fmtFileSize(a.size), fmtDateLux(a.createdAt)]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                  {attachmentState(a.stored) === 'ok' ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <a
                        href={`/tasks/${task.id}/attachments/${a.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center rounded-full border border-neutral-200 px-4 text-sm font-semibold text-brand-700 active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        Open
                      </a>
                      <a
                        href={`/tasks/${task.id}/attachments/${a.id}?download=1`}
                        className="inline-flex min-h-11 items-center rounded-full border border-neutral-200 px-4 text-sm font-medium text-neutral-700 active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        Save
                      </a>
                    </div>
                  ) : (
                    <p className="mt-1 break-all text-xs text-amber-800">
                      {attachmentState(a.stored) === 'unconfigured'
                        ? 'File storage is not set up on this server yet.'
                        : a.stored
                          ? `Missing from the server — nothing called ${a.stored} is in the upload directory.`
                          : 'No stored file name was ever recorded for this one.'}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {/* ── Comments ───────────────────────────────────────────────────── */}
      <Card className="mb-5">
        <CardBody>
          <SectionLabel>Comments</SectionLabel>
          {task.comments.length === 0 ? (
            <p className="text-sm text-neutral-600">No comments yet.</p>
          ) : (
            <ul className="space-y-4">
              {task.comments.map((c) => (
                <li key={c.id}>
                  <div className="text-xs text-neutral-500 tabular-nums">
                    {c.author?.name ?? 'Unknown'} · {fmtDateTimeLux(c.createdAt)}
                  </div>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-neutral-800 max-w-prose">
                    {c.body}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <form action={addOfficeTaskComment} className="mt-4 space-y-2">
            <input type="hidden" name="taskId" value={task.id} />
            <div>
              <Label htmlFor="body" className="sr-only">
                Add a comment
              </Label>
              <Textarea id="body" name="body" rows={3} required placeholder="Add a comment" />
            </div>
            <SubmitButton pendingLabel="Posting…" variant="secondary">
              Post comment
            </SubmitButton>
          </form>
        </CardBody>
      </Card>

      {/* ── Remove ─────────────────────────────────────────────────────── */}
      <Card className="mb-5 border-red-100">
        <CardBody>
          <SectionLabel>Remove</SectionLabel>
          <p className="text-sm text-neutral-600 max-w-prose">
            Finished work is better marked done than deleted — it stays searchable and keeps its
            date.
          </p>
          <form action={deleteOfficeTask} className="mt-3">
            <input type="hidden" name="id" value={task.id} />
            <ConfirmSubmitButton
              variant="secondary"
              className="text-red-700 border-red-200 hover:border-red-400 hover:text-red-800"
              title="Delete this task?"
              consequence={
                <>
                  <span className="font-semibold">{task.title}</span> is removed completely, along
                  with{' '}
                  <span className="font-semibold tabular-nums">{task.subtasks.length}</span>{' '}
                  {task.subtasks.length === 1 ? 'step' : 'steps'},{' '}
                  <span className="font-semibold tabular-nums">{task.comments.length}</span>{' '}
                  {task.comments.length === 1 ? 'comment' : 'comments'} and{' '}
                  <span className="font-semibold tabular-nums">{task.attachments.length}</span>{' '}
                  {task.attachments.length === 1 ? 'file reference' : 'file references'}. This
                  cannot be undone. The{' '}
                  <span className="font-semibold tabular-nums">{task.contacts.length}</span>{' '}
                  {task.contacts.length === 1 ? 'linked contact' : 'linked contacts'} are kept. Mark
                  it done instead to keep the record.
                </>
              }
              confirmLabel="Delete task"
              cancelLabel="Keep it"
              pendingLabel="Deleting…"
            >
              Delete this task
            </ConfirmSubmitButton>
          </form>
        </CardBody>
      </Card>

      {/* Mobile: Edit is the primary action on a detail screen. */}
      <MobilePrimaryAction href={`/tasks/${task.id}/edit`} label="Edit task" />
    </div>
  );
}
