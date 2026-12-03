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
import { contactKindLabel } from '@/lib/lead-merge';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { deleteContact, setContactKind } from '../actions';
import { ContactedBox } from '../ContactedBox';
import { MakeClientButton } from '../MakeClientButton';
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
      lead: { select: { id: true, name: true, venue: true, archivedAt: true } },
      convertedToClient: { select: { id: true, name: true } },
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

  const isSupplier = contact.kind === 'supplier';
  const listHref = isSupplier ? '/suppliers' : '/contacts';
  const otherKind = isSupplier ? 'lead' : 'supplier';

  return (
    <div className="max-w-3xl mx-auto">
      <Link
        href={listHref}
        className="inline-flex items-center min-h-11 -ml-1 px-1 text-sm text-neutral-500 hover:text-brand-700 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        ← {isSupplier ? 'Suppliers' : 'Leads'}
      </Link>

      <PageHeader
        title={contact.name}
        subtitle={[contactKindLabel(contact.kind), contactRoleLabel(contact.role), contact.company]
          .filter(Boolean)
          .join(' · ')}
        actions={
          <Link href={`/contacts/${contact.id}/edit`} className="hidden md:inline-flex">
            <Button variant="secondary">Edit</Button>
          </Link>
        }
      />


      {/* Where this person stands. Two questions and one correction: have we
          got back to them, are they a customer yet, and are they even the kind
          of person we filed them as. */}
      <Card className="mb-5">
        <CardBody>
          <SectionLabel>Where this stands</SectionLabel>
          <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
            {!isSupplier && (
              <div>
                <div className="text-sm text-neutral-500">Contacted</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <ContactedBox
                    id={contact.id}
                    name={contact.name}
                    contactedAt={contact.contactedAt}
                    variant="chip"
                  />
                  <span className="text-[15px] text-neutral-900 tabular-nums">
                    {contact.contactedAt ? (
                      fmtDateTimeLux(contact.contactedAt)
                    ) : (
                      <span className="text-neutral-500">Nobody has answered them yet</span>
                    )}
                  </span>
                </div>
              </div>
            )}

            {!isSupplier && (
              <div>
                <div className="text-sm text-neutral-500">Client</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  {contact.convertedToClient ? (
                    <>
                      <span className="text-[15px] text-neutral-900">
                        {contact.convertedToClient.name}
                      </span>
                      <Link
                        href={`/clients/${contact.convertedToClient.id}/edit`}
                        className="inline-flex min-h-11 items-center rounded text-sm font-medium text-brand-700 underline decoration-brand-300 underline-offset-4 hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        Open the client →
                      </Link>
                    </>
                  ) : (
                    <>
                      <MakeClientButton
                        id={contact.id}
                        name={contact.name}
                        clientId={null}
                        variant="chip"
                      />
                      <span className="text-sm text-neutral-500 max-w-prose">
                        Links the client they already are, if that e-mail has bought before.
                      </span>
                    </>
                  )}
                </div>
              </div>
            )}

            <div>
              <div className="text-sm text-neutral-500">What they are to us</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <span className="text-[15px] text-neutral-900">
                  {contactKindLabel(contact.kind)}
                </span>
                <form action={setContactKind}>
                  <input type="hidden" name="id" value={contact.id} />
                  <input type="hidden" name="kind" value={otherKind} />
                  <SubmitButton
                    variant="secondary"
                    size="md"
                    pendingLabel="Moving…"
                    className="whitespace-nowrap"
                  >
                    Move to {contactKindLabel(otherKind)}s
                  </SubmitButton>
                </form>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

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
            <Field label="Where they are">
              {[contact.city, contact.country].filter(Boolean).join(', ') || (
                <span className="text-neutral-500">Not recorded</span>
              )}
            </Field>
            <Field label="Campaign record">
              {contact.lead ? (
                <Link
                  href={`/admin/lead-archive/${contact.lead.id}`}
                  className="text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
                >
                  The lead row they came from →
                </Link>
              ) : (
                <span className="text-neutral-500">None — they were never a campaign lead</span>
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
                {/* Seven of the nine card photos were already gone from the old
                    hub before anything was moved: its database named the file
                    and its disk did not have it. There is nothing to retry and
                    nothing to fix, so this states the fact quietly instead of
                    raising an alarm the reader cannot act on. */}
                <p className="text-sm text-neutral-600 max-w-prose">
                  {photoState === 'unconfigured'
                    ? 'A photo of the paper card was taken, but file storage is not set up on this server, so it cannot be shown.'
                    : 'The photo of this card did not survive the old hub — its details were read off the card when it was scanned, and they are above.'}
                </p>
                <p className="mt-1 text-xs text-neutral-400 break-all">{contact.photo}</p>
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

      <MobilePrimaryAction
        href={`/contacts/${contact.id}/edit`}
        label={isSupplier ? 'Edit supplier' : 'Edit lead'}
      />
    </div>
  );
}
