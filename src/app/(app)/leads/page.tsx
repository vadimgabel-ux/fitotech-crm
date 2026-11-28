import Link from 'next/link';
import type { LeadStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { LeadStatusBadge } from './LeadStatusBadge';
import { LeadStatusControl } from './LeadStatusControl';
import { convertLeadToClient } from './actions';
import { cn } from '@/lib/cn';

export const dynamic = 'force-dynamic';

const FILTERS: { key: string; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'NEW', label: 'New' },
  { key: 'CONTACTED', label: 'Contacted' },
  { key: 'DEMO', label: 'Demo' },
  { key: 'WON', label: 'Won' },
  { key: 'LOST', label: 'Lost' },
  { key: 'AMBASSADOR', label: '⭐ Ambassadors' },
];

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const active = (status ?? 'all').toUpperCase();
  const where =
    active === 'AMBASSADOR' ? { isAmbassador: true } : active !== 'ALL' ? { status: active as LeadStatus } : {};

  const [leads, counts, ambassadorCount] = await Promise.all([
    prisma.lead.findMany({ where, orderBy: { createdAt: 'desc' }, take: 500, include: { touches: { select: { status: true, channel: true } } } }),
    prisma.lead.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.lead.count({ where: { isAmbassador: true } }),
  ]);

  const countFor = (s: string) =>
    s === 'ALL'
      ? counts.reduce((n, c) => n + c._count._all, 0)
      : s === 'AMBASSADOR'
        ? ambassadorCount
        : counts.find((c) => c.status === s)?._count._all ?? 0;

  const fmtDate = (d: Date) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

  return (
    <div>
      <PageHeader title="Leads" subtitle={`${leads.length} shown · ${countFor('ALL')} total`} />

      <div className="flex flex-wrap gap-2 mb-5">
        {FILTERS.map((f) => {
          const isActive = active === f.key.toUpperCase();
          return (
            <Link
              key={f.key}
              href={f.key === 'all' ? '/leads' : `/leads?status=${f.key}`}
              className={cn(
                'px-3 py-1.5 rounded-full text-sm transition-colors border',
                isActive
                  ? 'bg-brand-50 border-brand-300 text-brand-800 font-semibold'
                  : 'bg-white border-gray-200 text-gray-600 hover:border-brand-300',
              )}
            >
              {f.label} <span className="text-xs opacity-60">{countFor(f.key.toUpperCase())}</span>
            </Link>
          );
        })}
      </div>

      {leads.length === 0 ? (
        <Card className="p-10 text-center text-neutral-500">No leads yet.</Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-neutral-200">
            {leads.map((l) => (
              <li key={l.id} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/leads/${l.id}`} className="font-medium text-neutral-900 hover:text-brand-700">{l.venue || l.name}</Link>
                      {l.isAmbassador && <span title="Chef Ambassador candidate" className="text-amber-500">⭐</span>}
                      <LeadStatusBadge status={l.status} />
                      <span className="text-[11px] uppercase tracking-wide text-neutral-400">
                        {l.segment.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="mt-1 text-sm text-neutral-500 flex flex-wrap gap-x-3 gap-y-0.5">
                      {l.venue && l.name && l.venue !== l.name && <span>{l.name}</span>}
                      {l.city && <span>{l.city}</span>}
                      <span className="uppercase">{l.language}</span>
                      {l.email && <a href={`mailto:${l.email}`} className="text-brand-700 hover:underline">{l.email}</a>}
                      {l.phone && <span>{l.phone}</span>}
                      <span className="text-neutral-400">{fmtDate(l.createdAt)}</span>
                    </div>
                    {(l.source || l.product) && (
                      <div className="mt-1 text-xs text-neutral-400">{[l.source, l.product].filter(Boolean).join(' · ')}</div>
                    )}
                    {l.touches.length > 0 && (() => {
                      const em = l.touches.filter((t) => t.channel === 'email');
                      const li = l.touches.filter((t) => t.channel === 'linkedin');
                      const ig = l.touches.filter((t) => t.channel === 'instagram');
                      const wa = l.touches.filter((t) => t.channel === 'whatsapp');
                      const c = (a: typeof em) => `${a.filter((t) => t.status === 'SENT').length}/${a.length}`;
                      return (
                        <div className="mt-1 text-xs flex flex-wrap gap-x-3 items-center">
                          {em.length > 0 && <span className="text-brand-700">✉ {c(em)}</span>}
                          {li.length > 0 && <span className="text-[#0a66c2]"><strong>in</strong> {c(li)}</span>}
                          {ig.length > 0 && <span className="text-pink-600"><strong>ig</strong> {c(ig)}</span>}
                          {wa.length > 0 && <span className="text-[#25d366]"><strong>wa</strong> {c(wa)}</span>}
                          <Link href={`/leads/${l.id}`} className="text-neutral-500 underline hover:text-brand-800">open</Link>
                        </div>
                      );
                    })()}
                    {l.notes && <p className="mt-2 text-xs text-neutral-500 whitespace-pre-line">{l.notes}</p>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <LeadStatusControl id={l.id} status={l.status} />
                    {l.convertedToClientId ? (
                      <Link
                        href={`/clients/${l.convertedToClientId}/edit`}
                        className="text-xs text-brand-700 hover:underline whitespace-nowrap"
                      >
                        View client →
                      </Link>
                    ) : (
                      <form action={convertLeadToClient}>
                        <input type="hidden" name="id" value={l.id} />
                        <button
                          type="submit"
                          className="text-xs px-3 h-8 rounded-full border border-gray-200 text-gray-700 hover:border-brand-400 hover:text-brand-700 whitespace-nowrap"
                        >
                          → Client
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
