import Link from 'next/link';
import type { TouchKind } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { markTouchSent, skipTouch, setLinkedinAccepted } from '../actions';

export const dynamic = 'force-dynamic';

const SECTIONS: { key: TouchKind; title: string; hint?: string }[] = [
  { key: 'LI_CONNECT', title: 'Connection requests', hint: 'Aim for ~15–20/day so LinkedIn doesn’t flag your account.' },
  { key: 'LI_DM_1', title: 'Message #1 — after accept', hint: 'Only shown for leads whose connection request was accepted.' },
  { key: 'LI_DM_2', title: 'Message #2 — nudge', hint: 'Only shown for leads whose connection request was accepted.' },
];

function fmtDay(d: Date | null | undefined) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'Europe/Brussels' });
}

export default async function LinkedInTodo() {
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const [touches, awaiting, sentToday] = await Promise.all([
    prisma.leadTouch.findMany({
      where: {
        status: 'PLANNED',
        channel: 'linkedin',
        OR: [
          { kind: 'LI_CONNECT', lead: { status: { notIn: ['WON', 'LOST'] } } },
          { kind: 'LI_DM_1', lead: { status: { notIn: ['WON', 'LOST'] }, linkedinAccepted: true } },
          { kind: 'LI_DM_2', lead: { status: { notIn: ['WON', 'LOST'] }, linkedinAccepted: true } },
        ],
      },
      include: { lead: true },
      orderBy: [{ kind: 'asc' }, { createdAt: 'asc' }],
      take: 400,
    }),
    prisma.leadTouch.findMany({
      where: {
        status: 'SENT', channel: 'linkedin', kind: 'LI_CONNECT',
        lead: { linkedinAccepted: false, status: { notIn: ['WON', 'LOST'] } },
      },
      include: { lead: true },
      orderBy: { sentAt: 'asc' },
      take: 200,
    }),
    prisma.leadTouch.count({
      where: { status: 'SENT', channel: 'linkedin', kind: 'LI_CONNECT', sentAt: { gte: todayStart } },
    }),
  ]);

  const by = (k: TouchKind) => touches.filter((t) => t.kind === k);

  return (
    <div>
      <PageHeader
        title="LinkedIn — to-do"
        subtitle={`${touches.length} actionable · ${awaiting.length} awaiting accept · ${sentToday} connect${sentToday === 1 ? '' : 's'} sent today`}
      />

      <Card className="p-4 mb-5 bg-amber-50 border-amber-200 text-amber-900 text-sm">
        <strong>Flow:</strong> Open the profile → copy the text → click <em>Connect</em> (or send the message) in LinkedIn → come back and press <em>Mark as sent</em>. Once accepted, mark it accepted and the follow-up DMs unlock.
        <br />
        <strong>Safe pace:</strong> ~15–20 connection requests per day.
      </Card>

      {/* Awaiting acceptance */}
      {awaiting.length > 0 && (
        <div className="mb-8">
          <h2 className="font-display text-lg font-bold text-gray-900 mb-1">
            ⏳ Awaiting acceptance <span className="text-sm font-normal text-neutral-400">({awaiting.length})</span>
          </h2>
          <p className="text-xs text-neutral-500 mb-3">Connection request sent — when they accept on LinkedIn, click <em>Mark accepted</em> to unlock the follow-up messages.</p>
          <div className="space-y-3">
            {awaiting.map((t) => (
              <Card key={t.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm">
                    <Link href={`/leads/${t.leadId}`} className="font-medium text-gray-900 hover:text-brand-700">{t.lead.venue ?? t.lead.name}</Link>
                    <span className="ml-2 text-xs uppercase text-neutral-400">{t.lead.language}</span>
                    <span className="ml-2 text-xs text-neutral-400">· sent {fmtDay(t.sentAt)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {t.lead.linkedinUrl && (
                      <a href={t.lead.linkedinUrl} target="_blank" rel="noreferrer" className="inline-flex items-center h-8 px-3 rounded-full text-xs font-semibold text-white bg-[#0a66c2] hover:bg-[#004182]">Open profile</a>
                    )}
                    <form action={setLinkedinAccepted}>
                      <input type="hidden" name="id" value={t.leadId} />
                      <input type="hidden" name="on" value="1" />
                      <button type="submit" className="inline-flex items-center h-8 px-3 rounded-full text-xs font-semibold text-white bg-gradient-to-r from-brand-600 to-emerald-500 shadow shadow-brand-500/25">Mark accepted</button>
                    </form>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {touches.length === 0 && awaiting.length === 0 && (
        <Card className="p-10 text-center text-neutral-500">Nothing pending on LinkedIn. 🎉</Card>
      )}

      {SECTIONS.map((s) => {
        const items = by(s.key);
        if (!items.length) return null;
        return (
          <div key={s.key} className="mb-8">
            <h2 className="font-display text-lg font-bold text-gray-900 mb-1">
              {s.title} <span className="text-sm font-normal text-neutral-400">({items.length})</span>
            </h2>
            {s.hint && <p className="text-xs text-neutral-500 mb-3">{s.hint}</p>}
            <div className="space-y-3">
              {items.map((t) => (
                <Card key={t.id} className="p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                    <div className="text-sm">
                      <Link href={`/leads/${t.leadId}`} className="font-medium text-gray-900 hover:text-brand-700">{t.lead.venue ?? t.lead.name}</Link>
                      <span className="ml-2 text-xs uppercase text-neutral-400">{t.lead.language}</span>
                      {t.lead.city && <span className="ml-2 text-xs text-neutral-400">· {t.lead.city}</span>}
                    </div>
                    {t.lead.linkedinUrl ? (
                      <a href={t.lead.linkedinUrl} target="_blank" rel="noreferrer" className="inline-flex items-center h-8 px-3 rounded-full text-xs font-semibold text-white bg-[#0a66c2] hover:bg-[#004182]">Open LinkedIn →</a>
                    ) : (
                      <span className="text-xs text-amber-700">no LinkedIn URL on this lead</span>
                    )}
                  </div>
                  <textarea
                    readOnly
                    rows={Math.min(10, (t.body.match(/\n/g)?.length ?? 0) + 2)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200 bg-neutral-50 text-sm leading-relaxed font-sans"
                    defaultValue={t.body}
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <form action={markTouchSent}>
                      <input type="hidden" name="id" value={t.id} />
                      <button type="submit" className="inline-flex items-center h-8 px-4 rounded-full text-xs font-semibold text-white bg-gradient-to-r from-brand-600 to-emerald-500 shadow shadow-brand-500/25 hover:scale-[1.02] transition-all">
                        Mark as sent
                      </button>
                    </form>
                    <form action={skipTouch}>
                      <input type="hidden" name="id" value={t.id} />
                      <button type="submit" className="text-xs text-neutral-400 hover:text-neutral-600">skip</button>
                    </form>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
