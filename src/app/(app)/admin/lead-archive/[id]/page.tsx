import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { requireUser } from '@/lib/session';
import { fmtDateLux, fmtDateTimeLux } from '@/lib/date';
import { segmentLabel } from '@/lib/lead-merge';
import { LeadStatusBadge } from '../LeadStatusBadge';

export const dynamic = 'force-dynamic';

// One row of the closed record, read-only.
//
// This is also where an old /leads/<id> link lands when that lead was never
// merged into a person — somebody following a bookmark from the campaign is
// asking "who was this and what did we send them", and this answers it
// without pretending the lead is still being worked.

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-neutral-500">{label}</dt>
      <dd className="mt-0.5 break-words text-[15px] text-neutral-900">{children}</dd>
    </div>
  );
}

const none = <span className="text-neutral-500">Not recorded</span>;

export default async function ArchivedLeadPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;

  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      convertedToClient: { select: { id: true, name: true } },
      contacts: { select: { id: true, name: true, kind: true } },
      touches: { orderBy: { createdAt: 'desc' }, take: 20 },
      _count: { select: { touches: true, tasks: true } },
    },
  });
  if (!lead) notFound();

  const person = lead.contacts[0];

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/admin/lead-archive"
        className="-ml-1 inline-flex min-h-11 items-center rounded px-1 text-sm text-neutral-500 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        ← Cold campaign archive
      </Link>

      <PageHeader
        title={lead.venue || lead.name}
        subtitle={[segmentLabel(lead.segment), lead.city, lead.language?.toUpperCase()]
          .filter(Boolean)
          .join(' · ')}
      />

      <p className="mb-5 max-w-prose rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm leading-relaxed text-neutral-700">
        {lead.archivedAt ? (
          <>
            Archived on <span className="tabular-nums">{fmtDateLux(lead.archivedAt)}</span>. Part of
            the cold campaign that ended: nothing on this page can be changed, and this row is in no
            list and no count.
          </>
        ) : (
          <>
            A lead row kept as a record. The relationship itself lives in People now — this page is
            what the campaign knew about them.
          </>
        )}
      </p>

      {person && (
        <Card className="mb-5 border-brand-100">
          <CardBody>
            <p className="text-sm text-neutral-700">
              This lead was merged into a person on{' '}
              {person.kind === 'supplier' ? 'the supplier list' : 'the lead list'}.
            </p>
            <Link
              href={`/contacts/${person.id}`}
              className="mt-1 inline-flex min-h-11 items-center rounded font-semibold text-brand-700 underline decoration-brand-300 underline-offset-4 hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              Open {person.name} in People →
            </Link>
          </CardBody>
        </Card>
      )}

      <Card className="mb-5">
        <CardBody>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <LeadStatusBadge status={lead.status} />
            {lead.isAmbassador && (
              <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                Ambassador candidate
              </span>
            )}
            {lead.convertedToClient && (
              <Link
                href={`/clients/${lead.convertedToClient.id}/edit`}
                className="inline-flex min-h-11 items-center rounded px-1 text-sm font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                Client: {lead.convertedToClient.name} →
              </Link>
            )}
          </div>

          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Field label="Contact name">{lead.name}</Field>
            <Field label="Venue">{lead.venue ?? none}</Field>
            <Field label="E-mail">
              {lead.email ? (
                <a
                  href={`mailto:${lead.email}`}
                  className="break-all rounded text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  {lead.email}
                </a>
              ) : (
                none
              )}
            </Field>
            <Field label="Phone">{lead.phone ?? none}</Field>
            <Field label="City">{lead.city ?? none}</Field>
            <Field label="Country">{lead.country ?? none}</Field>
            <Field label="Where they came from">{lead.source ?? none}</Field>
            <Field label="Asked about">{lead.product ?? none}</Field>
            <Field label="LinkedIn">{lead.linkedinUrl ?? none}</Field>
            <Field label="Instagram">{lead.instagramHandle ?? none}</Field>
            <Field label="Added">
              <span className="tabular-nums">{fmtDateTimeLux(lead.createdAt)}</span>
            </Field>
            <Field label="Tasks still attached">
              <span className="tabular-nums">{lead._count.tasks}</span>
            </Field>
          </dl>

          {lead.notes && (
            <div className="mt-5">
              <dt className="text-sm text-neutral-500">Notes</dt>
              <p className="mt-0.5 max-w-prose whitespace-pre-line text-[15px] leading-relaxed text-neutral-800">
                {lead.notes}
              </p>
            </div>
          )}
        </CardBody>
      </Card>

      <Card className="mb-5">
        <CardBody>
          <div className="mb-2 text-xs uppercase tracking-wide text-neutral-500">
            What was sent to them
          </div>
          {lead._count.touches === 0 ? (
            <p className="max-w-prose text-sm text-neutral-600">
              Nothing was ever sent to this address.
            </p>
          ) : (
            <>
              <p className="text-sm tabular-nums text-neutral-600">
                {lead._count.touches} {lead._count.touches === 1 ? 'message' : 'messages'}
                {lead._count.touches > lead.touches.length
                  ? ` · the ${lead.touches.length} most recent are listed`
                  : ''}
              </p>
              <ul className="mt-3 divide-y divide-neutral-100">
                {lead.touches.map((t) => (
                  <li key={t.id} className="py-2 text-sm">
                    <span className="font-medium text-neutral-800">{t.kind}</span>{' '}
                    <span className="text-neutral-600">{t.status.toLowerCase()}</span>
                    <span className="ml-2 text-xs tabular-nums text-neutral-500">
                      {fmtDateLux(t.sentAt ?? t.createdAt)}
                    </span>
                    {t.subject && (
                      <span className="mt-0.5 block break-words text-neutral-600">{t.subject}</span>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
