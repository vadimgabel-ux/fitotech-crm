import Link from 'next/link';
import type { TouchKind } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { markTouchSent, skipTouch } from '../leads/actions';
import { SendTouchButton } from '../leads/[id]/SendTouchButton';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { SkipTouchButton } from '../leads/SkipTouchButton';

const ORDER: Record<TouchKind, number> = {
  AMBASSADOR: -1, COLD_1: 0, FOLLOWUP_2: 1, FOLLOWUP_3: 2,
  LI_CONNECT: 3, LI_DM_1: 4, LI_DM_2: 5, IG_DM_1: 6, IG_DM_2: 7,
  WA_MSG_1: 8, WA_MSG_2: 9, OTHER: 10,
};

const KIND_SHORT: Record<TouchKind, string> = {
  AMBASSADOR: 'Ambassador invite', COLD_1: 'Cold email', FOLLOWUP_2: 'Follow-up #2', FOLLOWUP_3: 'Follow-up #3',
  LI_CONNECT: 'Connection request', LI_DM_1: 'DM #1', LI_DM_2: 'DM #2', IG_DM_1: 'DM #1', IG_DM_2: 'DM #2',
  WA_MSG_1: 'Message #1', WA_MSG_2: 'Message #2', OTHER: 'Message',
};

type Bucket = 'ambassador' | 'linkedin' | 'instagram' | 'whatsapp' | 'email';

const BUCKETS: { key: Bucket; label: string; icon: string; href: string; accent: string; cap: number; hint?: string }[] = [
  { key: 'ambassador', label: 'Chef Ambassador', icon: '⭐', href: '/marketing/today?channel=ambassador', accent: 'text-amber-700 bg-amber-50 border-amber-200', cap: 5 },
  { key: 'linkedin', label: 'LinkedIn', icon: 'in', href: '/marketing/today?channel=linkedin', accent: 'text-[#0a66c2] bg-blue-50 border-blue-200', cap: 5, hint: 'Keep to ~15–20 connection requests/day.' },
  { key: 'instagram', label: 'Instagram', icon: 'ig', href: '/marketing/today?channel=instagram', accent: 'text-pink-700 bg-pink-50 border-pink-200', cap: 5 },
  { key: 'whatsapp', label: 'WhatsApp', icon: 'wa', href: '/marketing/today?channel=whatsapp', accent: 'text-[#1da851] bg-emerald-50 border-emerald-200', cap: 5 },
  { key: 'email', label: 'Email (manual)', icon: '✉', href: '/marketing/today?channel=email', accent: 'text-brand-700 bg-brand-50 border-brand-200', cap: 4 },
];

function igUrl(handle: string | null) {
  return handle ? `https://www.instagram.com/${handle.replace(/^@/, '')}/` : null;
}
function waUrl(phone: string | null, text: string) {
  const d = (phone ?? '').replace(/[^\d]/g, '');
  return d ? `https://wa.me/${d}?text=${encodeURIComponent(text)}` : null;
}

export async function OutreachTodoPanel() {
  const [touches, awaiting] = await Promise.all([
    prisma.leadTouch.findMany({
      where: {
        status: 'PLANNED',
        lead: { status: { notIn: ['WON', 'LOST'] } },
        OR: [
          { kind: 'AMBASSADOR' },
          { channel: 'linkedin', kind: 'LI_CONNECT' },
          { channel: 'linkedin', kind: { in: ['LI_DM_1', 'LI_DM_2'] }, lead: { linkedinAccepted: true } },
          { channel: 'instagram' },
          { channel: 'whatsapp' },
          { channel: 'email', kind: { in: ['COLD_1', 'FOLLOWUP_2', 'FOLLOWUP_3'] }, lead: { autopilot: false, email: { not: null } } },
        ],
      },
      include: { lead: true },
      take: 800,
    }),
    prisma.leadTouch.count({
      where: { status: 'SENT', channel: 'linkedin', kind: 'LI_CONNECT', lead: { linkedinAccepted: false, status: { notIn: ['WON', 'LOST'] } } },
    }),
  ]);

  const bucketOf = (kind: TouchKind, channel: string): Bucket | null => {
    if (kind === 'AMBASSADOR') return 'ambassador';
    if (channel === 'linkedin') return 'linkedin';
    if (channel === 'instagram') return 'instagram';
    if (channel === 'whatsapp') return 'whatsapp';
    if (channel === 'email') return 'email';
    return null;
  };

  // Keep only the NEXT action per (lead, bucket) — the lowest-order pending touch.
  const sorted = [...touches].sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);
  const nextByKey = new Map<string, (typeof touches)[number]>();
  for (const t of sorted) {
    const b = bucketOf(t.kind, t.channel);
    if (!b) continue;
    const key = `${t.leadId}|${b}`;
    if (!nextByKey.has(key)) nextByKey.set(key, t);
  }
  const items = [...nextByKey.values()];
  const inBucket = (b: Bucket) => items.filter((t) => bucketOf(t.kind, t.channel) === b);

  const total = items.length;

  if (total === 0 && awaiting === 0) {
    return (
      <Card className="p-6 mb-6 bg-gradient-to-br from-brand-50 to-emerald-50 border-brand-200">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🎉</span>
          <div>
            <div className="font-display font-semibold text-gray-900">Outreach inbox zero</div>
            <div className="text-sm text-gray-600">No manual touches pending. Email autopilot keeps running in the background.</div>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-4 sm:p-6 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="font-display text-lg font-bold text-gray-900">
          <Link href="/marketing/today" className="inline-flex items-center min-h-11 rounded hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">Today&apos;s outreach</Link> <span className="text-sm font-normal text-neutral-600">· {total} action{total === 1 ? '' : 's'} to send by hand</span>
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {BUCKETS.map((b) => {
            const n = inBucket(b.key).length;
            if (!n) return null;
            return (
              <Link key={b.key} href={b.href} className={`inline-flex items-center gap-1 min-h-11 px-4 rounded-full text-sm font-semibold border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${b.accent}`}>
                <span>{b.icon}</span> {n}
              </Link>
            );
          })}
          {awaiting > 0 && (
            <Link href="/leads/linkedin" className="inline-flex items-center gap-1 min-h-11 px-4 rounded-full text-sm font-semibold border text-neutral-700 bg-neutral-50 border-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
              ⏳ {awaiting}
            </Link>
          )}
        </div>
      </div>

      <div className="space-y-5">
        {BUCKETS.map((b) => {
          const list = inBucket(b.key);
          if (!list.length) return null;
          const shown = list.slice(0, b.cap);
          return (
            <div key={b.key}>
              <div className="flex items-center justify-between mb-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-neutral-500">
                  <span className={`inline-flex items-center justify-center w-5 h-5 rounded mr-1.5 text-xs font-bold border ${b.accent}`}>{b.icon}</span>
                  {b.label} <span className="text-neutral-600 font-normal">· {list.length}</span>
                </h3>
                <Link href={b.href} className="inline-flex items-center min-h-11 px-2 -mr-2 rounded text-sm text-brand-700 hover:text-brand-800 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">see all →</Link>
              </div>
              {b.hint && <p className="text-xs text-neutral-600 mb-1.5">{b.hint}</p>}
              <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-100">
                {shown.map((t) => {
                  const l = t.lead;
                  const open =
                    b.key === 'linkedin' ? l.linkedinUrl
                    : b.key === 'instagram' ? igUrl(l.instagramHandle)
                    : b.key === 'whatsapp' ? waUrl(l.phone, t.body)
                    : null;
                  const isEmail = b.key === 'email' || b.key === 'ambassador';
                  return (
                    <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                      <div className="min-w-0">
                        <Link href={`/leads/${l.id}`} className="inline-flex items-center min-h-11 rounded text-sm font-medium text-gray-900 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">{l.venue ?? l.name}</Link>
                        <span className="ml-2 text-xs uppercase text-neutral-600">{l.language}</span>
                        <span className="ml-2 text-xs text-neutral-600">· {KIND_SHORT[t.kind]}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {open && (
                          <a href={open} target="_blank" rel="noreferrer" className="inline-flex items-center min-h-11 px-4 rounded-full text-sm font-semibold border border-neutral-200 text-neutral-700 hover:border-brand-400 hover:text-brand-700">Open →</a>
                        )}
                        {isEmail ? (
                          l.email ? (
                            <SendTouchButton id={t.id} to={l.email} subject={t.subject} />
                          ) : (
                            <Link href={`/leads/${l.id}`} className="inline-flex items-center min-h-11 px-2 rounded text-sm text-amber-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">Add an email →</Link>
                          )
                        ) : (
                          <>
                            <form action={markTouchSent}>
                              <input type="hidden" name="id" value={t.id} />
                              <SubmitButton pendingLabel="Saving…">Mark sent</SubmitButton>
                            </form>
                            <form action={skipTouch}>
                              <input type="hidden" name="id" value={t.id} />
                              <SkipTouchButton />
                            </form>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {list.length > shown.length && (
                <div className="mt-1 text-xs text-neutral-600">+{list.length - shown.length} more — <Link href={b.href} className="inline-flex items-center min-h-11 px-1 rounded text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">open {b.label}</Link></div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
