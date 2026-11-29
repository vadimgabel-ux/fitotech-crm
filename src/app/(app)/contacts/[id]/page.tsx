import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { MobilePrimaryAction } from '@/components/MobilePrimaryAction';
import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { fmtDateTimeLux } from '@/lib/date';
import { storedFileState } from '@/lib/uploads';
import { contactRoleLabel, contactSourceLong } from '@/lib/office';
import { ConsentNote } from '../ConsentNote';
import { deleteContact, recordWritePermission } from '../actions';
import { mayWriteTo } from '@/lib/office';
import { TaskRow, TASK_ROW_SELECT, isOverdue, type TaskRowData } from '../../tasks/TaskRow';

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
        include: { task: { select: TASK_ROW_SELECT } },
      },
    },
  });

  if (!contact) notFound();

  const now = new Date();
  const openTasks = contact.tasks.filter((t) => !t.task.done);
  // Open first, oldest date first — the same order the task list uses, so the
  // thing that is late is at the top here too.
  const taskRows = [...contact.tasks]
    .map((t) => t.task as unknown as TaskRowData)
    .sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return (a.dueAt?.getTime() ?? Infinity) - (b.dueAt?.getTime() ?? Infinity);
    });

  const overdueTasks = taskRows.filter((t) => isOverdue(t, now)).length;

  // The card photograph: the bytes are under UPLOAD_DIR and `/contacts/<id>/photo`
  // serves them. Only a row whose file really is missing gets a sentence
  // instead of the picture.
  const photoState = await storedFileState(contact.photo);

  return (
    <div className="max-w-3xl mx-auto">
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
        <form action={recordWritePermission} className="mt-3">
          <input type="hidden" name="id" value={contact.id} />
          <input
            type="hidden"
            name="intent"
            value={mayWriteTo(contact.notice) ? 'withdraw' : 'grant'}
          />
          {mayWriteTo(contact.notice) ? (
            <ConfirmSubmitButton
              variant="secondary"
              title="Record that permission is withdrawn?"
              consequence={
                <>
                  A line saying <span className="font-semibold">{contact.name}</span> withdrew
                  permission to be written to is added to the note, with today’s date and your
                  name. The earlier lines stay. After this, do not write to them.
                </>
              }
              confirmLabel="Record withdrawal"
              confirmVariant="danger"
              pendingLabel="Recording…"
            >
              Record that they withdrew permission
            </ConfirmSubmitButton>
          ) : (
            <ConfirmSubmitButton
              variant="secondary"
              title="Record that they agreed to be written to?"
              consequence={
                <>
                  Only do this if <span className="font-semibold">{contact.name}</span> has said, in
                  person, by phone or in writing, that you may e-mail them. A line saying so is
                  added to the note, with today’s date and your name, and the list will show{' '}
                  <span className="font-semibold">May write</span>.
                </>
              }
              confirmLabel="Record permission"
              confirmVariant="primary"
              pendingLabel="Recording…"
            >
              Record that they agreed to be written to
            </ConfirmSubmitButton>
          )}
        </form>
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
            {photoState === 'ok' ? (
              <>
                {/* The card itself, big enough to read a handwritten number
                    off on a phone, and a tap opens it full size. */}
                <a
                  href={`/contacts/${contact.id}/photo`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block overflow-hidden rounded-xl border border-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/contacts/${contact.id}/photo`}
                    alt={`Business card of ${contact.name}`}
                    className="block w-full max-w-sm bg-neutral-50 object-contain"
                  />
                </a>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={`/contacts/${contact.id}/photo`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center rounded-full border border-neutral-200 px-4 text-sm font-semibold text-brand-700 active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    Open full size
                  </a>
                  <a
                    href={`/contacts/${contact.id}/photo?download=1`}
                    className="inline-flex min-h-11 items-center rounded-full border border-neutral-200 px-4 text-sm font-medium text-neutral-700 active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    Save
                  </a>
                </div>
                <p className="mt-2 text-xs text-neutral-500 max-w-prose">
                  The details above were read off this card when it was scanned.
                </p>
              </>
            ) : (
              <>
                <p className="text-sm text-neutral-700 max-w-prose">
                  A photo of the paper card was taken, stored as{' '}
                  <span className="font-medium break-all">{contact.photo}</span>.
                </p>
                <p className="mt-1 text-sm text-amber-800 max-w-prose">
                  {photoState === 'unconfigured'
                    ? 'File storage is not set up on this server, so the image cannot be shown.'
                    : `The image itself is missing from the server — nothing called ${contact.photo} is in the upload directory. The details above were read off it when the card was scanned.`}
                </p>
              </>
            )}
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

      {/* Their tasks, in the same rows the task list and the client page use —
          tick box and all, so a follow-up can be closed from the person. */}
      <Card className="mb-5 overflow-hidden">
        <CardBody className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <SectionLabel>Tasks</SectionLabel>
              <p className="text-sm text-neutral-500 tabular-nums">
                {contact.tasks.length === 0
                  ? 'None yet'
                  : `${openTasks.length} open${overdueTasks > 0 ? ` · ${overdueTasks} overdue` : ''} · ${contact.tasks.length} in all`}
              </p>
            </div>
            <Link href={`/tasks/new?contact=${contact.id}`} className="inline-flex">
              <Button variant="secondary" size="md">
                New task
              </Button>
            </Link>
          </div>
        </CardBody>
        {contact.tasks.length === 0 ? (
          <CardBody className="pt-0">
            <p className="text-sm text-neutral-600 max-w-prose">
              No task mentions this person yet. Start one here and it is attached to them, with
              their e-mail, phone and consent note one tap away.
            </p>
          </CardBody>
        ) : (
          <ul className="border-t border-neutral-200 divide-y divide-neutral-100">
            {taskRows.map((task) => (
              <TaskRow key={task.id} task={task} now={now} hidePerson />
            ))}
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

      <MobilePrimaryAction href={`/contacts/${contact.id}/edit`} label="Edit contact" />
    </div>
  );
}
