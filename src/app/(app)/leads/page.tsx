import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { LeadStatusBadge } from './LeadStatusBadge';
import { LeadStatusControl } from './LeadStatusControl';
import { archiveLead, archiveLeadsInFilter, convertLeadToClient, unarchiveLead } from './actions';
import { LEAD_FILTERS, leadFilterKey, leadFilterLabel, leadListWhere } from './filters';
import { cn } from '@/lib/cn';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';

export const dynamic = 'force-dynamic';

// ─────────────────────────────────────────────────────────────────────
// Leads — everyone who has got in touch, and nobody else.
//
// Until now this list was a campaign monitor: each row carried four "sent /
// planned" counters per channel, and 348 of the 362 rows were names bought for
// a cold e-mail campaign that did not work. A hotel that filled in the form on
// the site was one line in three hundred and fifty, indistinguishable from a
// name off a list that never answered.
//
// So the counters are gone with the campaign, and a lead can be archived: set
// aside, out of the list and out of every count, in one tap, with nothing
// deleted and nothing to regret. The Archived chip at the end of the row of
// filters is the only way back to them — and it is the only filter that shows
// them, which is what makes the other seven trustworthy.
// ─────────────────────────────────────────────────────────────────────

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const active = leadFilterKey(status);
  const archivedView = active === 'ARCHIVED';

  const [leads, counts, ambassadorCount, archivedCount, liveCount] = await Promise.all([
    prisma.lead.findMany({
      where: leadListWhere(active),
      orderBy: archivedView ? { archivedAt: 'desc' } : { createdAt: 'desc' },
      take: 500,
    }),
    prisma.lead.groupBy({ by: ['status'], where: { archivedAt: null }, _count: { _all: true } }),
    prisma.lead.count({ where: { isAmbassador: true, archivedAt: null } }),
    prisma.lead.count({ where: { archivedAt: { not: null } } }),
    prisma.lead.count({ where: { archivedAt: null } }),
  ]);

  const countFor = (key: string) =>
    key === 'ALL'
      ? liveCount
      : key === 'ARCHIVED'
        ? archivedCount
        : key === 'AMBASSADOR'
          ? ambassadorCount
          : counts.find((c) => c.status === key)?._count._all ?? 0;

  const shown = countFor(active);
  const subtitle = archivedView
    ? `${leads.length} archived · not counted anywhere else`
    : `${leads.length} shown · ${liveCount} in the list${archivedCount > 0 ? ` · ${archivedCount} archived` : ''}`;

  const fmtDate = (d: Date) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

  return (
    <div>
      <PageHeader title="Leads" subtitle={subtitle} />

      <div className="flex flex-wrap gap-2 mb-5">
        {LEAD_FILTERS.map((f) => {
          const isActive = active === f.key;
          return (
            <Link
              key={f.key}
              href={f.href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'inline-flex items-center min-h-11 px-4 rounded-full text-sm motion-safe:transition-colors border',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                isActive
                  ? 'bg-brand-50 border-brand-300 text-brand-800 font-semibold'
                  : 'bg-white border-gray-200 text-gray-600 hover:border-brand-300',
              )}
            >
              {f.label} <span className="ml-1.5 text-xs opacity-70 tabular-nums">{countFor(f.key)}</span>
            </Link>
          );
        })}
      </div>

      {archivedView && leads.length > 0 && (
        <p className="mb-5 max-w-prose rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">
          Set aside. These leads are in no other view and in no count — the list, Today and the
          reports behave as if they were not there. Nothing has been deleted: everything written
          down about each of them is still here, and <strong className="font-semibold">Un-archive</strong>{' '}
          puts one back where it was.
        </p>
      )}

      {leads.length === 0 ? (
        <Card className="p-8 sm:p-10 text-center">
          {active === 'ALL' ? (
            <>
              <p className="text-neutral-800 font-medium">No leads yet</p>
              <p className="mt-1 text-sm text-neutral-600 max-w-prose mx-auto">
                A lead appears here when somebody asks about the M60 on the site, or when you make
                one from a business card on the contacts page.
              </p>
            </>
          ) : archivedView ? (
            <>
              <p className="text-neutral-800 font-medium">Nothing is archived</p>
              <p className="mt-1 text-sm text-neutral-600 max-w-prose mx-auto">
                Archiving a lead sets it aside without deleting it. Anything archived shows up
                here, and only here.
              </p>
            </>
          ) : (
            <>
              <p className="text-neutral-800 font-medium">
                No leads with status {leadFilterLabel(active)}
              </p>
              <Link
                href="/leads"
                className="mt-4 inline-flex items-center min-h-11 px-5 rounded-full border border-neutral-300 text-sm font-medium text-neutral-700 hover:border-brand-400 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                Show all leads
              </Link>
            </>
          )}
        </Card>
      ) : (
        <>
          <Card className="overflow-hidden">
            <ul className="divide-y divide-neutral-200">
              {leads.map((l) => (
                <li key={l.id} className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/leads/${l.id}`}
                          className="inline-flex items-center min-h-11 rounded font-medium text-neutral-900 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                        >
                          {l.venue || l.name}
                        </Link>
                        {l.archivedAt && (
                          <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                            Archived {fmtDate(l.archivedAt)}
                          </span>
                        )}
                        {l.isAmbassador && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                            <span aria-hidden="true">⭐</span> Ambassador
                          </span>
                        )}
                        <LeadStatusBadge status={l.status} />
                        <span className="text-xs uppercase tracking-wide text-neutral-600">
                          {l.segment.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="mt-1 text-sm text-neutral-600 flex flex-wrap gap-x-3 gap-y-0.5">
                        {l.venue && l.name && l.venue !== l.name && <span>{l.name}</span>}
                        {l.city && <span>{l.city}</span>}
                        <span className="uppercase">{l.language}</span>
                        {l.email && (
                          <a
                            href={`mailto:${l.email}`}
                            className="inline-flex items-center min-h-11 rounded text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                          >
                            {l.email}
                          </a>
                        )}
                        {l.phone && <span>{l.phone}</span>}
                        <span>{fmtDate(l.createdAt)}</span>
                      </div>
                      {(l.source || l.product) && (
                        <div className="mt-1 text-xs text-neutral-600">
                          {[l.source, l.product].filter(Boolean).join(' · ')}
                        </div>
                      )}
                      {l.notes && (
                        <p className="mt-2 text-xs text-neutral-600 whitespace-pre-line">{l.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <LeadStatusControl id={l.id} status={l.status} />
                      {l.convertedToClientId ? (
                        <Link
                          href={`/clients/${l.convertedToClientId}/edit`}
                          className="inline-flex items-center min-h-11 px-2 rounded text-sm text-brand-700 hover:underline whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                        >
                          View client →
                        </Link>
                      ) : (
                        <form action={convertLeadToClient}>
                          <input type="hidden" name="id" value={l.id} />
                          <SubmitButton
                            variant="secondary"
                            size="sm"
                            className="min-h-11 whitespace-nowrap"
                            pendingLabel="Converting…"
                          >
                            Convert
                          </SubmitButton>
                        </form>
                      )}
                      {/* Reversible either way, so no confirmation on one lead. */}
                      <form action={l.archivedAt ? unarchiveLead : archiveLead}>
                        <input type="hidden" name="id" value={l.id} />
                        <SubmitButton
                          variant="secondary"
                          size="sm"
                          className="min-h-11 whitespace-nowrap"
                          pendingLabel={l.archivedAt ? 'Restoring…' : 'Archiving…'}
                        >
                          {l.archivedAt ? 'Un-archive' : 'Archive'}
                        </SubmitButton>
                      </form>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          {/* The whole filter at once — how 348 bought names leave the list
              without 348 taps. The count is in the question, and the question
              is asked before anything moves (ui-guidelines §8). */}
          <form action={archiveLeadsInFilter} className="mt-4 flex flex-wrap items-center gap-3">
            <input type="hidden" name="filter" value={active} />
            <ConfirmSubmitButton
              variant="secondary"
              confirmVariant="primary"
              title={archivedView ? `Un-archive all ${shown}?` : `Archive all ${shown}?`}
              consequence={
                archivedView ? (
                  <>
                    All <strong className="font-semibold tabular-nums">{shown}</strong> archived
                    leads come back into the list and into every count.{' '}
                    <strong className="font-semibold">Nothing is deleted either way</strong> — you
                    can archive them again.
                  </>
                ) : (
                  <>
                    <strong className="font-semibold tabular-nums">{shown}</strong>{' '}
                    {shown === 1 ? 'lead' : 'leads'}
                    {active === 'ALL' ? '' : ` with status ${leadFilterLabel(active)}`} leave the
                    list and every count on it.{' '}
                    <strong className="font-semibold">Nothing is deleted</strong>: they stay under
                    the Archived filter with their notes and their history, and Un-archive puts any
                    of them back.
                  </>
                )
              }
              confirmLabel={archivedView ? `Un-archive ${shown}` : `Archive ${shown}`}
              cancelLabel="Leave them alone"
              pendingLabel={archivedView ? 'Restoring…' : 'Archiving…'}
            >
              {archivedView ? `Un-archive all ${shown}` : `Archive all ${shown}`}
            </ConfirmSubmitButton>
            <span className="text-xs text-gray-600 max-w-prose">
              {archivedView
                ? 'Puts every archived lead back in the list.'
                : 'Everything this filter is showing, set aside in one go. Reversible.'}
            </span>
          </form>

          {leads.length === 500 && (
            <p className="mt-3 text-xs text-gray-600">
              The 500 most recent are shown; the bulk action above covers all {shown}.
            </p>
          )}
        </>
      )}
    </div>
  );
}
