import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { cn } from '@/lib/cn';
import { fmtDateLux, fmtDateTimeLux } from '@/lib/date';
import { contactRoleLabel, contactSourceLong } from '@/lib/office';
import { ConsentNote } from '../ConsentNote';
import { deleteContact } from '../actions';
import { dueLabel, isOverdue } from '../../tasks/TaskRow';

export const dynamic = 'force-dynamic';

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <div className="mb-2 text-xs uppercase tracking-wide text-neutral-500">{children}</div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-neutral-500 text-sm">{label}</dt>
      <dd className="mt-0.5 text-[15px] text-neutral-900 break-words">{children}</dd>
    </div>
  );
}

const LANG_LABEL: Record<string, string> = {
  en: 'English',
  fr: 'French',
  de: 'German',
  nl: 'Dutch',
};

export default async function ContactDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const contact = await prisma.contact.findUnique({
    where: { id },
    include: {
      lead: { select: { id: true, name: true, venue: true } },
      tasks: {
        orderBy: { createdAt: 'desc' },
        include: {
          task: {
            select: {
              id: true,
              title: true,
              done: true,
              dueAt: true,
              allDay: true,
              group: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!contact) notFound();

  const now = new Date();
  const openTasks = contact.tasks.filter((t) => !t.task.done);

  return (
    <div className="max-w-3xl mx-auto pb-24 md:pb-0">
      <Link
        href="/contacts"
        className="inline-flex items-center min-h-11 -ml-1 px-1 text-sm text-neutral-500 hover:text-brand-700 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        ← Contacts
      </Link>

      <PageHeader
        title={contact.name}
        subtitle={[contactRoleLabel(contact.role), contact.company]
          .filter(Boolean)
          .join(' · ') || 'No company recorded'}
        actions={
          <Link href={`/contacts/${contact.id}/edit`} className="hidden md:inline-flex">
            <Button variant="secondary">Edit</Button>
          </Link>
        }
      />

      {/* Consent first, above the e-mail address it governs. Burying it under
          the details is how a mail goes to somebody who never agreed to one. */}
      <div className="mb-5">
        <ConsentNote notice={contact.notice} mailed={contact.mailed} />
      </div>

      <Card className="mb-5">
        <CardBody>
          <SectionLabel>How to reach them</SectionLabel>
          <div className="flex flex-col gap-1">
            {contact.email ? (
              <a
                href={`mailto:${contact.email}`}
                className="inline-flex min-h-11 items-center break-all rounded text-[15px] text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                {contact.email}
              </a>
            ) : (
              <span className="text-[15px] text-neutral-500">No e-mail address</span>
            )}
            {contact.phone ? (
              <a
                href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}
                className="inline-flex min-h-11 items-center rounded text-[15px] text-brand-700 hover:underline tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                {contact.phone}
              </a>
            ) : (
              <span className="text-[15px] text-neutral-500">No phone number</span>
            )}
          </div>

          <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Field label="How we got them">{contactSourceLong(contact.source)}</Field>
            <Field label="Added">
              <span className="tabular-nums">{fmtDateTimeLux(contact.createdAt)}</span>
            </Field>
            <Field label="Event">
              {contact.eventTag ?? <span className="text-neutral-500">Not recorded</span>}
            </Field>
            <Field label="Collected by">
              {contact.owner ?? <span className="text-neutral-500">Not recorded</span>}
            </Field>
            <Field label="Language">{LANG_LABEL[contact.lang] ?? contact.lang}</Field>
            <Field label="Sales lead">
              {contact.lead ? (
                <Link
                  href={`/leads/${contact.lead.id}`}
                  className="text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
                >
                  {contact.lead.venue ?? contact.lead.name} →
                </Link>
              ) : (
                <span className="text-neutral-500">Not a lead — this is a contact only</span>
              )}
            </Field>
          </dl>

          {contact.clientIp && (
            <p className="mt-4 text-xs text-neutral-500 tabular-nums">
              Submitted from {contact.clientIp}
            </p>
          )}
        </CardBody>
      </Card>

      {contact.photo && (
        <Card className="mb-5">
          <CardBody>
            <SectionLabel>Card photo</SectionLabel>
            <p className="text-sm text-neutral-700 max-w-prose">
              A photo of the paper card was taken, stored as{' '}
              <span className="font-medium break-all">{contact.photo}</span>.
            </p>
            <p className="mt-1 text-sm text-amber-800 max-w-prose">
              The image itself is not here yet — it is still on the old hub. The details above were
              read off it when the card was scanned.
            </p>
          </CardBody>
        </Card>
      )}

      {contact.note && (
        <Card className="mb-5">
          <CardBody>
            <SectionLabel>Notes</SectionLabel>
            <p className="whitespace-pre-line text-[15px] leading-relaxed text-neutral-800 max-w-prose">
              {contact.note}
            </p>
          </CardBody>
        </Card>
      )}

      <Card className="mb-5 overflow-hidden">
        <div className="px-4 pt-4 sm:px-6">
          <SectionLabel>
            Tasks
            {contact.tasks.length > 0 && ` · ${openTasks.length} of ${contact.tasks.length} open`}
          </SectionLabel>
        </div>
        {contact.tasks.length === 0 ? (
          <CardBody className="pt-0">
            <p className="text-sm text-neutral-600 max-w-prose">
              No task mentions this person. Open a task and link them from there to put the
              follow-up and the consent note on one screen.
            </p>
          </CardBody>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {contact.tasks.map(({ task }) => {
              const overdue = isOverdue(task, now);
              return (
                <li key={task.id}>
                  <Link
                    href={`/tasks/${task.id}`}
                    className="block min-h-11 p-4 active:bg-neutral-50 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                  >
                    <span
                      className={cn(
                        'block break-words text-[15px]',
                        task.done
                          ? 'text-neutral-500 line-through'
                          : 'font-medium text-neutral-900',
                      )}
                    >
                      {task.title}
                    </span>
                    <span className="mt-0.5 block text-xs">
                      <span className={overdue ? 'font-medium text-red-800' : 'text-neutral-500'}>
                        {task.done
                          ? 'Done'
                          : task.dueAt
                            ? `${overdue ? '⚠ Overdue · ' : ''}${dueLabel(task.dueAt, task.allDay, now)}`
                            : 'Open · no date'}
                      </span>
                      {task.group && <span className="text-neutral-500"> · {task.group.name}</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card className="mb-5 border-red-100">
        <CardBody>
          <SectionLabel>Remove</SectionLabel>
          <p className="text-sm text-neutral-600 max-w-prose">
            Deleting a contact also deletes the record of what they agreed to. If you only want them
            out of the way, clear the e-mail address instead.
          </p>
          <form action={deleteContact} className="mt-3">
            <input type="hidden" name="id" value={contact.id} />
            <ConfirmSubmitButton
              variant="secondary"
              className="text-red-700 border-red-200 hover:border-red-400 hover:text-red-800"
              title="Delete this contact?"
              consequence={
                <>
                  <span className="font-semibold">{contact.name}</span> is removed completely,
                  including the consent note{' '}
                  {contact.notice ? (
                    <>
                      — “<span className="italic">{contact.notice}</span>” —
                    </>
                  ) : null}{' '}
                  and{' '}
                  <span className="font-semibold tabular-nums">{contact.tasks.length}</span>{' '}
                  {contact.tasks.length === 1 ? 'task link' : 'task links'}. This cannot be undone.
                  The {contact.tasks.length === 1 ? 'task itself stays' : 'tasks themselves stay'}.
                </>
              }
              confirmLabel="Delete contact"
              cancelLabel="Keep them"
              pendingLabel="Deleting…"
            >
              Delete this contact
            </ConfirmSubmitButton>
          </form>
        </CardBody>
      </Card>

      <div className="md:hidden fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Link href={`/contacts/${contact.id}/edit`} className="block">
          <Button size="lg" className="w-full">
            Edit contact
          </Button>
        </Link>
      </div>
    </div>
  );
}
