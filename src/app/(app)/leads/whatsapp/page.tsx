import Link from 'next/link';
import type { TouchKind } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { markTouchSent, skipTouch } from '../actions';

export const dynamic = 'force-dynamic';

const SECTIONS: { key: TouchKind; title: string; hint?: string }[] = [
  { key: 'WA_MSG_1', title: 'Message #1 — intro', hint: 'Only venues with a phone number show here. Open WhatsApp, paste, send by hand, then Mark as sent.' },
  { key: 'WA_MSG_2', title: 'Message #2 — nudge', hint: 'A short follow-up a few days later if there was no reply.' },
];

function waUrl(phone: string | null | undefined, text: string) {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export default async function WhatsAppTodo() {
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const [touches, sentToday] = await Promise.all([
    prisma.leadTouch.findMany({
      where: {
        status: 'PLANNED',
        channel: 'whatsapp',
        lead: { status: { notIn: ['WON', 'LOST'] } },
      },
      include: { lead: true },
      orderBy: [{ kind: 'asc' }, { createdAt: 'asc' }],
      take: 400,
    }),
    prisma.leadTouch.count({
      where: { status: 'SENT', channel: 'whatsapp', sentAt: { gte: todayStart } },
    }),
  ]);

  const by = (k: TouchKind) => touches.filter((t) => t.kind === k);

  return (
    <div>
      <PageHeader
        title="WhatsApp — to-do"
        subtitle={`${touches.length} actionable · ${sentToday} message${sentToday === 1 ? '' : 's'} sent today`}
      />

      <Card className="p-4 mb-5 bg-emerald-50 border-emerald-200 text-emerald-900 text-sm">
        <strong>Flow:</strong> Click <em>Open WhatsApp</em> (text is pre-filled) → review → send in WhatsApp → come back and press <em>Mark as sent</em>.
        <br />
        Only business numbers — keep it polite and low-volume; WhatsApp blocks cold blasting.
      </Card>

      {touches.length === 0 && (
        <Card className="p-10 text-center text-neutral-500">Nothing pending on WhatsApp. 🎉</Card>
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
              {items.map((t) => {
                const url = waUrl(t.lead.phone, t.body);
                return (
                  <Card key={t.id} className="p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                      <div className="text-sm">
                        <Link href={`/leads/${t.leadId}`} className="font-medium text-gray-900 hover:text-brand-700">{t.lead.venue ?? t.lead.name}</Link>
                        <span className="ml-2 text-xs uppercase text-neutral-400">{t.lead.language}</span>
                        {t.lead.city && <span className="ml-2 text-xs text-neutral-400">· {t.lead.city}</span>}
                        {t.lead.phone && <span className="ml-2 text-xs text-neutral-400">· {t.lead.phone}</span>}
                      </div>
                      {url ? (
                        <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center h-8 px-3 rounded-full text-xs font-semibold text-white bg-[#25d366] hover:bg-[#1da851]">Open WhatsApp →</a>
                      ) : (
                        <span className="text-xs text-amber-700">no phone number on this lead</span>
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
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
