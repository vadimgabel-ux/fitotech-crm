import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { OFFICE_TASK_WHERE } from '@/lib/task-scope';
import { TaskForm, type TaskFormFor } from '../TaskForm';

export const dynamic = 'force-dynamic';

// /tasks/new                — a task on its own: opens the add row on /tasks
// /tasks/new?parent=<id>    — a step under another task
// /tasks/new?client=<id>    — a task for a client, started from their page
// /tasks/new?contact=<id>   — the same for a contact
// /tasks/new?lead=<id>      — the same for a lead
//
// The person's id arrives in the URL and is looked up here rather than trusted:
// an id that names nobody is a 404, not a task quietly filed under nothing.

export default async function NewTaskPage({
  searchParams,
}: {
  searchParams: Promise<{ parent?: string; client?: string; contact?: string; lead?: string }>;
}) {
  const { parent, client, contact, lead } = await searchParams;

  // A task of its own is typed straight into the list now. The form stays for
  // the cases that need a context the list cannot guess: a step under a given
  // task, or a task started from a person's page.
  if (!parent && !client && !contact && !lead) redirect('/tasks?new=1');

  const [groups, users, parentTask, clientRow, contactRow, leadRow] = await Promise.all([
    prisma.taskGroup.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true },
    }),
    prisma.user.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
    parent
      ? prisma.task.findFirst({
          where: { id: parent, ...OFFICE_TASK_WHERE },
          select: { id: true, title: true },
        })
      : null,
    client ? prisma.client.findUnique({ where: { id: client }, select: { id: true, name: true } }) : null,
    contact
      ? prisma.contact.findUnique({ where: { id: contact }, select: { id: true, name: true } })
      : null,
    lead
      ? prisma.lead.findUnique({ where: { id: lead }, select: { id: true, name: true, venue: true } })
      : null,
  ]);

  if (parent && !parentTask) notFound();
  if (client && !clientRow) notFound();
  if (contact && !contactRow) notFound();
  if (lead && !leadRow) notFound();

  const forPerson: TaskFormFor | undefined = clientRow
    ? {
        name: clientRow.name,
        what: 'the client',
        clientId: clientRow.id,
        backTo: `/clients/${clientRow.id}/edit`,
      }
    : contactRow
      ? {
          name: contactRow.name,
          what: 'the contact',
          contactId: contactRow.id,
          backTo: `/contacts/${contactRow.id}`,
        }
      : leadRow
        ? {
            name: leadRow.venue || leadRow.name,
            // A lead row is the cold campaign's record now; the few tasks
            // still attached to one go back to the archive.
            what: 'the archived lead',
            leadId: leadRow.id,
            backTo: `/admin/lead-archive/${leadRow.id}`,
          }
        : undefined;

  const backHref = forPerson?.backTo ?? (parentTask ? `/tasks/${parentTask.id}` : '/tasks');
  const backLabel = forPerson
    ? forPerson.name
    : parentTask
      ? 'Back to the task'
      : 'Tasks';

  return (
    <div className="max-w-md mx-auto">
      <Link
        href={backHref}
        className="inline-flex items-center min-h-11 -ml-1 px-1 text-sm text-neutral-500 hover:text-brand-700 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        ← {backLabel}
      </Link>
      <PageHeader title={parentTask ? 'New step' : 'New task'} />
      <Card>
        <CardBody>
          <TaskForm
            groups={groups}
            users={users}
            parentId={parentTask?.id}
            parentTitle={parentTask?.title}
            cancelHref={backHref}
            forPerson={forPerson}
          />
        </CardBody>
      </Card>
    </div>
  );
}
