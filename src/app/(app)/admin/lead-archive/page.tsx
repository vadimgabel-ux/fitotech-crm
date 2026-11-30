import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { requireUser } from '@/lib/session';
import { fmtDateShortLux } from '@/lib/date';
import { segmentLabel } from '@/lib/lead-merge';
import { LeadStatusBadge } from './LeadStatusBadge';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 100;

// ─────────────────────────────────────────────────────────────────────
// The cold campaign archive — a closed record, pushed out of the way.
//
// In October 2026 a cold e-mail campaign went out to names bought for it. It
// did not work: no reply became a customer. The 348 leads, the 1 245 sends in
// `LeadTouch` and the 184 replies in `InboundMessage` are the record of that,
// and nothing in the app reads any of it.
//
// So it is not in People any more. People is for relationships somebody is
// working, and three hundred names that never answered made the dozen real
// enquiries unreadable — which is the whole reason Leads and Contacts were
// merged into one list of actual people.
//
// It is kept, and kept honest: nothing here edits, archives, converts or
// deletes a row. It answers one question — "what happened in that campaign,
// and did we write to this person before?" — and that is all it offers.
// ─────────────────────────────────────────────────────────────────────

export default async function LeadArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; show?: string }>;
}) {
  await requireUser();

  const sp = await searchParams;
  const q = (sp.q ?? '').trim();
  // "merged" is the handful of live leads that became people in November; the
  // default view is the campaign itself.
  const show = sp.show === 'merged' || sp.show === 'all' ? sp.show : 'campaign';

  const scope: Prisma.LeadWhereInput =
    show === 'all'
      ? {}
      : show === 'merged'
        ? { archivedAt: null }
        : { archivedAt: { not: null } };

  const where: Prisma.LeadWhereInput = q
    ? {
        AND: [
          scope,
          {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { venue: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
              { city: { contains: q, mode: 'insensitive' } },
            ],
          },
        ],
      }
    : scope;

  const [leads, matching, archivedCount, liveCount, touchCount, inboundCount] = await Promise.all([
    prisma.lead.findMany({
      where,
      orderBy: [{ archivedAt: 'desc' }, { createdAt: 'desc' }],
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        venue: true,
        email: true,
        city: true,
        segment: true,
        status: true,
        archivedAt: true,
        createdAt: true,
        _count: { select: { touches: true } },
        contacts: { select: { id: true, name: true }, take: 1 },
      },
    }),
    prisma.lead.count({ where }),
    prisma.lead.count({ where: { archivedAt: { not: null } } }),
    prisma.lead.count({ where: { archivedAt: null } }),
    prisma.leadTouch.count(),
    prisma.inboundMessage.count(),
  ]);

  const tabs = [
    { key: 'campaign', label: 'The campaign', count: archivedCount },
    { key: 'merged', label: 'Merged into People', count: liveCount },
    { key: 'all', label: 'Everything', count: archivedCount + liveCount },
  ] as const;

  return (
    <div>
      <PageHeader
        title="Cold campaign archive"
        subtitle={`${archivedCount} archived ${archivedCount === 1 ? 'lead' : 'leads'} · ${touchCount} sent · ${inboundCount} ${inboundCount === 1 ? 'reply' : 'replies'}`}
        actions={
          <Link href="/admin" className="hidden md:inline-flex">
            <Button variant="secondary">Back to Settings</Button>
          </Link>
        }
      />

      <p className="mb-5 max-w-prose rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm leading-relaxed text-neutral-700">
        A closed record. In October 2026 a cold e-mail campaign went out to{' '}
        <strong className="font-semibold tabular-nums">{archivedCount}</strong>{' '}
        {archivedCount === 1 ? 'bought name' : 'bought names'}; it
        ended without a customer and it is not being worked. Nothing here can be edited, converted
        or deleted, and none of it is counted anywhere else in the CRM. The people we actually have
        a relationship with are in <strong className="font-semibold">People → Leads</strong>.
      </p>

      <div className="mb-3 flex flex-wrap gap-2">
        {tabs.map((t) => {
          const isCurrent = show === t.key;
          return (
            <Link
              key={t.key}
              href={t.key === 'campaign' ? '/admin/lead-archive' : `/admin/lead-archive?show=${t.key}`}
              aria-current={isCurrent ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${
                isCurrent
                  ? 'border-brand-300 bg-brand-50 font-semibold text-brand-800'
                  : 'border-neutral-200 bg-white text-neutral-600 hover:border-brand-300'
              }`}
            >
              {t.label}
              <span className="ml-1.5 text-xs tabular-nums opacity-70">{t.count}</span>
            </Link>
          );
        })}
      </div>

      <form action="/admin/lead-archive" method="get" role="search" className="mb-5 flex gap-2">
        {show !== 'campaign' && <input type="hidden" name="show" value={show} />}
        <label htmlFor="archive-q" className="sr-only">
          Search the archive by name, venue, e-mail or city
        </label>
        <input
          id="archive-q"
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Name, venue, e-mail or city"
          autoCapitalize="none"
          spellCheck={false}
          className="h-11 min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 text-[15px] placeholder:text-neutral-500 focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        />
        <button
          type="submit"
          className="h-11 shrink-0 rounded-lg border border-neutral-300 bg-white px-5 text-[15px] font-medium text-neutral-700 hover:border-brand-400 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          Search
        </button>
      </form>

      {leads.length === 0 ? (
        <Card className="p-8 sm:p-10 text-center">
          <p className="font-medium text-neutral-800">
            {q ? 'Nothing in the archive matches that' : 'The archive is empty'}
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-neutral-500">
            {q
              ? 'The search looks at the name, the venue, the e-mail address and the city.'
              : 'No lead row has been set aside. Nothing to look at here.'}
          </p>
          {q && (
            <Link href="/admin/lead-archive" className="mt-4 inline-block">
              <Button variant="secondary" size="lg">
                Show the whole archive
              </Button>
            </Link>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-neutral-100">
            {leads.map((l) => {
              const person = l.contacts[0];
              return (
                <li key={l.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <Link
                      href={`/admin/lead-archive/${l.id}`}
                      className="inline-flex min-h-11 min-w-0 items-center rounded font-semibold text-neutral-900 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      <span className="break-words">{l.venue || l.name}</span>
                    </Link>
                    <span className="shrink-0 text-xs tabular-nums text-neutral-500">
                      {l.archivedAt
                        ? `archived ${fmtDateShortLux(l.archivedAt)}`
                        : `added ${fmtDateShortLux(l.createdAt)}`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-neutral-600">
                    {l.venue && l.name !== l.venue && <span className="break-words">{l.name}</span>}
                    {l.city && <span>{l.city}</span>}
                    <span className="text-xs uppercase tracking-wide">
                      {segmentLabel(l.segment)}
                    </span>
                    <LeadStatusBadge status={l.status} />
                    {l._count.touches > 0 && (
                      <span className="text-xs tabular-nums text-neutral-500">
                        {l._count.touches} sent
                      </span>
                    )}
                  </div>
                  {l.email && <div className="break-all text-sm text-neutral-600">{l.email}</div>}
                  {person && (
                    <div className="mt-1">
                      <Link
                        href={`/contacts/${person.id}`}
                        className="inline-flex min-h-11 items-center rounded text-sm font-medium text-brand-700 underline decoration-brand-300 underline-offset-4 hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        Now a person in People: {person.name} →
                      </Link>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {matching > leads.length && (
            <p className="border-t border-neutral-100 px-4 py-3 text-xs text-neutral-600">
              The first {leads.length} are shown, of {matching}. Search to reach the rest.
            </p>
          )}
        </Card>
      )}
    </div>
  );
}
