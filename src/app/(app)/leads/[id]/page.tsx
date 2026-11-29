import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { cn } from '@/lib/cn';
import { OFFICE_TASK_WHERE } from '@/lib/task-scope';
import { TaskRow, TASK_ROW_SELECT, isOverdue, type TaskRowData } from '../../tasks/TaskRow';
import { LeadStatusBadge } from '../LeadStatusBadge';
import { LeadStatusControl } from '../LeadStatusControl';
import { archiveLead, convertLeadToClient, setAmbassador, unarchiveLead, updateLead } from '../actions';
import { SubmitButton } from '@/components/ui/SubmitButton';

export const dynamic = 'force-dynamic';

// ─────────────────────────────────────────────────────────────────────
// One lead: a person who got in touch.
//
// What was here was a sending machine with a person attached — an autopilot
// switch, a "LinkedIn accepted" flag, a compose box with five channels, and a
// stack of eleven drafted touches with "Mark as sent" under each. All of it
// belonged to a cold campaign that did not work, and all of it is gone.
//
// What is left is the four things actually asked of this screen: who they are
// and how to reach them, what state the conversation is in, what we owe them
// (their open tasks, the same rows as the task list), and the two ways a lead
// ends — converted into a client, or archived.
// ─────────────────────────────────────────────────────────────────────

const fieldClass =
  'mt-1 w-full h-11 px-3 rounded-lg border border-neutral-300 text-[15px] placeholder:text-neutral-500 focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500';

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const now = new Date();

  const lead = await prisma.lead.findUnique({ where: { id } });
  if (!lead) notFound();

  const [openTasks, doneTaskCount] = await Promise.all([
    prisma.task.findMany({
      where: { ...OFFICE_TASK_WHERE, leadId: lead.id, done: false },
      orderBy: [{ pinned: 'desc' }, { dueAt: 'asc' }, { createdAt: 'desc' }],
      take: 50,
      select: TASK_ROW_SELECT,
    }),
    prisma.task.count({ where: { ...OFFICE_TASK_WHERE, leadId: lead.id, done: true } }),
  ]);
  const taskRows = openTasks as unknown as TaskRowData[];
  const overdue = taskRows.filter((t) => isOverdue(t, now)).length;

  return (
    <div>
      <PageHeader
        title={lead.venue || lead.name}
        subtitle={[lead.segment.replace('_', ' '), lead.city, lead.language?.toUpperCase()]
          .filter(Boolean)
          .join(' · ')}
        actions={
          <Link
            href={lead.archivedAt ? '/leads?status=ARCHIVED' : '/leads'}
            className="inline-flex items-center min-h-11 px-2 rounded text-sm text-neutral-600 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            ← {lead.archivedAt ? 'Archived leads' : 'All leads'}
          </Link>
        }
      />

      {lead.archivedAt && (
        <p className="mb-5 max-w-prose rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">
          <strong className="font-semibold">Archived</strong> on{' '}
          {new Date(lead.archivedAt).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            timeZone: 'Europe/Brussels',
          })}
          . Set aside: this lead is in no list and in no count. Nothing has been deleted, and
          Un-archive below puts it back.
        </p>
      )}

      {/* Lead summary + inline editor */}
      <Card className="p-5 mb-5">
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <LeadStatusBadge status={lead.status} />
          <LeadStatusControl id={lead.id} status={lead.status} />
          <form action={setAmbassador}>
            <input type="hidden" name="id" value={lead.id} />
            <input type="hidden" name="on" value={lead.isAmbassador ? '0' : '1'} />
            <button
              type="submit"
              title="Mark this lead as a Chef Ambassador candidate (bespoke pitch)"
              aria-pressed={lead.isAmbassador}
              className={cn(
                'inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full text-sm font-medium border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                lead.isAmbassador
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-white border-gray-200 text-gray-700 hover:border-amber-300',
              )}
            >
              <span aria-hidden="true">⭐</span> Ambassador {lead.isAmbassador ? 'on' : 'off'}
            </button>
          </form>
          {lead.convertedToClientId ? (
            <Link
              href={`/clients/${lead.convertedToClientId}/edit`}
              className="inline-flex items-center min-h-11 px-2 rounded text-sm text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              View client →
            </Link>
          ) : (
            <form action={convertLeadToClient}>
              <input type="hidden" name="id" value={lead.id} />
              <SubmitButton variant="secondary" pendingLabel="Converting…">
                Convert to client
              </SubmitButton>
            </form>
          )}
          {/* Reversible, and it says which way it goes — so it asks nothing. */}
          <form action={lead.archivedAt ? unarchiveLead : archiveLead}>
            <input type="hidden" name="id" value={lead.id} />
            <SubmitButton
              variant="secondary"
              pendingLabel={lead.archivedAt ? 'Restoring…' : 'Archiving…'}
            >
              {lead.archivedAt ? 'Un-archive' : 'Archive'}
            </SubmitButton>
          </form>
        </div>

        <form action={updateLead} className="grid sm:grid-cols-2 gap-3">
          <input type="hidden" name="id" value={lead.id} />
          <label className="text-sm text-neutral-700">
            Contact name
            <input name="name" defaultValue={lead.name} className={fieldClass} />
          </label>
          <label className="text-sm text-neutral-700">
            Venue
            <input name="venue" defaultValue={lead.venue ?? ''} className={fieldClass} />
          </label>
          <label className="text-sm text-neutral-700">
            Email
            <input
              name="email"
              defaultValue={lead.email ?? ''}
              placeholder="name@domain.com"
              className={fieldClass}
            />
          </label>
          <label className="text-sm text-neutral-700">
            Phone
            <input name="phone" defaultValue={lead.phone ?? ''} className={fieldClass} />
          </label>
          <label className="text-sm text-neutral-700">
            City
            <input name="city" defaultValue={lead.city ?? ''} className={fieldClass} />
          </label>
          <label className="text-sm text-neutral-700 sm:col-span-2">
            LinkedIn profile
            <input
              name="linkedinUrl"
              defaultValue={lead.linkedinUrl ?? ''}
              placeholder="https://www.linkedin.com/in/…"
              className={fieldClass}
            />
          </label>
          <label className="text-sm text-neutral-700 sm:col-span-2">
            Instagram handle
            <input
              name="instagramHandle"
              defaultValue={lead.instagramHandle ?? ''}
              placeholder="@chefname or chefname"
              className={fieldClass}
            />
          </label>
          <label className="text-sm text-neutral-700 sm:col-span-2">
            Notes
            <textarea
              name="notes"
              defaultValue={lead.notes ?? ''}
              rows={3}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-neutral-300 text-[15px] leading-relaxed focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            />
          </label>
          <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
            <SubmitButton variant="secondary" pendingLabel="Saving…">
              Save contact
            </SubmitButton>
            {lead.source && <span className="text-xs text-neutral-600">From: {lead.source}</span>}
          </div>
        </form>
      </Card>

      {/* What we owe them. The same rows, and the same tick box, as the task list. */}
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-gray-900">Tasks</h2>
          {(taskRows.length > 0 || doneTaskCount > 0) && (
            <p className="mt-0.5 text-sm text-neutral-600 tabular-nums">
              {taskRows.length} open
              {overdue > 0 && ` · ${overdue} overdue`}
              {doneTaskCount > 0 && ` · ${doneTaskCount} done`}
            </p>
          )}
        </div>
        <Link href={`/tasks/new?lead=${lead.id}`} className="inline-flex">
          <Button variant="secondary" size="md">
            New task
          </Button>
        </Link>
      </div>

      {taskRows.length === 0 ? (
        <Card className="p-5">
          <p className="text-sm text-neutral-600 max-w-prose">
            {doneTaskCount > 0
              ? `Nothing open for this lead. ${doneTaskCount} ${doneTaskCount === 1 ? 'task is' : 'tasks are'} done.`
              : 'Nothing open for this lead. A call to make, a sample to send, a visit to arrange — it goes here and shows up in the task list with their name on it.'}
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-neutral-100">
            {taskRows.map((task) => (
              <TaskRow key={task.id} task={task} now={now} hidePerson />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
