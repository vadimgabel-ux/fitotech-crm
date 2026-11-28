import Link from 'next/link';
import type { Lead, LeadTouch, Task } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { cn } from '@/lib/cn';
import {
  bucketOfTouch, TOUCH_ORDER, dateBucket, DATE_BUCKET_LABEL,
  channelMeta, type DateBucket, type OutreachBucket,
} from '@/lib/marketing';
import { MARKETING_TASK_WHERE } from '@/lib/task-scope';
import { AddTaskForm } from '../AddTaskForm';
import { TouchRow, TaskRow } from '../AgendaRow';
import type { RowAction } from '../ActionModal';

export const dynamic = 'force-dynamic';

type TouchWithLead = LeadTouch & { lead: Lead };
type TaskWithLead = Task & { lead: Lead | null };

// A normalized agenda item — either a planned outreach touch or a planner task.
type Item =
  | { kind: 'touch'; when: Date | null; ch: OutreachBucket; order: number; touch: TouchWithLead }
  | { kind: 'task'; when: Date | null; ch: 'task'; order: number; task: TaskWithLead };

const DATE_ORDER: DateBucket[] = ['overdue', 'today', 'tomorrow', 'week', 'later', 'ready'];
const READY_GROUP_ORDER: (OutreachBucket | 'task')[] = ['ambassador', 'linkedin', 'instagram', 'whatsapp', 'email', 'task'];
// Daily batch size per channel — opening a channel shows just today's quota, not the whole backlog.
const READY_DAILY: Record<string, number> = { linkedin: 6, instagram: 8, whatsapp: 5, email: 8, ambassador: 5, task: 50 };
const READY_CAP_DEFAULT = 8;

// Channel filter chips.
const FILTERS: { key: string; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'email', label: 'Email' },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'ambassador', label: 'Ambassador' },
  { key: 'task', label: 'Tasks' },
];

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<{ channel?: string; all?: string }>;
}) {
  const sp = await searchParams;
  const filter = sp.channel && FILTERS.some((f) => f.key === sp.channel) ? sp.channel : 'all';
  const showAll = sp.all === '1'; // bypass the daily cap for the filtered channel
  const now = new Date();
  const sod = new Date(now); sod.setHours(0, 0, 0, 0); // start of today (for "done today" counts)

  const [touches, tasks] = await Promise.all([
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
          { channel: 'email', kind: { in: ['COLD_1', 'FOLLOWUP_2', 'FOLLOWUP_3', 'OTHER'] }, lead: { autopilot: false, email: { not: null } } },
          // Autopilot emails: shown read-only for visibility (cron sends them automatically).
          { channel: 'email', kind: { in: ['COLD_1', 'FOLLOWUP_2', 'FOLLOWUP_3'] }, lead: { autopilot: true, email: { not: null } } },
        ],
      },
      include: { lead: true },
      take: 1000,
    }),
    prisma.task.findMany({
      // Outreach tasks only. Office tasks live in the same table since the
      // team hub was merged in, and an expo errand in this agenda pushes a due
      // follow-up off the first screen — see src/lib/task-scope.ts.
      where: { done: false, ...MARKETING_TASK_WHERE },
      include: { lead: true },
      orderBy: [{ dueAt: 'asc' }],
      take: 500,
    }),
  ]);

  // How many of each channel were already sent TODAY — used to show the remaining daily quota.
  const sentTodayRows = await prisma.leadTouch.groupBy({
    by: ['channel'],
    where: { status: 'SENT', sentAt: { gte: sod } },
    _count: { _all: true },
  });
  const sentToday: Record<string, number> = {};
  for (const r of sentTodayRows) sentToday[r.channel] = r._count._all;

  // Normalize.
  const all: Item[] = [];
  for (const t of touches) {
    const ch = bucketOfTouch(t.kind, t.channel);
    if (!ch) continue;
    all.push({ kind: 'touch', when: t.scheduledFor, ch, order: TOUCH_ORDER[t.kind], touch: t });
  }
  for (const t of tasks) {
    all.push({ kind: 'task', when: t.dueAt, ch: 'task', order: 50, task: t });
  }

  // Bucket a set of items by date. Undated touches are reduced to the NEXT action
  // per (lead, channel) and dropped into the "ready" pool; undated tasks land in "ready".
  const buildBuckets = (items: Item[]): Record<DateBucket, Item[]> => {
    const readyPool = items.filter((i): i is Extract<Item, { kind: 'touch' }> => i.kind === 'touch' && !i.when);
    const nextByKey = new Map<string, Item>();
    for (const i of [...readyPool].sort((a, b) => a.order - b.order)) {
      const key = `${i.touch.leadId}|${i.ch}`;
      if (!nextByKey.has(key)) nextByKey.set(key, i);
    }
    const b: Record<DateBucket, Item[]> = { overdue: [], today: [], tomorrow: [], week: [], later: [], ready: [] };
    for (const i of items) {
      if (i.kind === 'touch' && !i.when) continue;
      b[dateBucket(i.when, now)].push(i);
    }
    for (const i of nextByKey.values()) b.ready.push(i);
    for (const key of DATE_ORDER) {
      b[key].sort((a, c) => (a.when?.getTime() ?? Infinity) - (c.when?.getTime() ?? Infinity) || a.order - c.order);
    }
    return b;
  };

  // Counts per channel come from the UNFILTERED set so every chip shows its true
  // backlog regardless of which filter is active.
  const globalBuckets = buildBuckets(all);
  const counts: Record<string, number> = {};
  let total = 0;
  for (const key of DATE_ORDER) {
    for (const i of globalBuckets[key]) {
      counts[i.ch] = (counts[i.ch] ?? 0) + 1;
      total += 1;
    }
  }

  // The rendered agenda uses the active filter; reuse globalBuckets when showing all.
  const filtered = filter === 'all' ? all : all.filter((i) => i.ch === filter);
  const buckets = filter === 'all' ? globalBuckets : buildBuckets(filtered);
  let renderedTotal = 0;
  for (const key of DATE_ORDER) renderedTotal += buckets[key].length;

  // For lead-linked email/ambassador tasks, find the prepared message so the task
  // can pop it open directly (employee-friendly: click → review → send).
  const nextTouchByKey = new Map<string, TouchWithLead>();
  for (const t of [...touches].sort((a, b) => TOUCH_ORDER[a.kind] - TOUCH_ORDER[b.kind])) {
    const b = bucketOfTouch(t.kind, t.channel);
    if (!b) continue;
    const key = `${t.leadId}|${b}`;
    if (!nextTouchByKey.has(key)) nextTouchByKey.set(key, t);
  }
  const taskAction = (task: TaskWithLead): RowAction | undefined => {
    if (!task.lead) return undefined;
    const bucket = task.channel === 'ambassador' ? 'ambassador' : task.channel === 'email' ? 'email' : null;
    if (!bucket) return undefined;
    const t = nextTouchByKey.get(`${task.lead.id}|${bucket}`);
    if (!t) return undefined;
    return { touchId: t.id, bucket, leadName: t.lead.venue ?? t.lead.name, leadEmail: t.lead.email, subject: t.subject, body: t.body, openUrl: null };
  };

  const renderRow = (i: Item) =>
    i.kind === 'touch'
      ? <TouchRow key={`t-${i.touch.id}`} touch={i.touch} />
      : <TaskRow key={`k-${i.task.id}`} task={i.task} action={taskAction(i.task)} />;

  return (
    <div>
      {/* "Agenda", not "Today": Today is now the home screen, and two screens
          with the same name is the muddle this restructure exists to end. */}
      <PageHeader
        title="Agenda"
        subtitle="Outreach and tasks across every channel — what to send, write and do."
      />

      <Card className="p-4 mb-5">
        <AddTaskForm />
      </Card>

      {/* Channel filter chips */}
      <div className="flex flex-wrap gap-1.5 mb-5">
        {FILTERS.map((f) => {
          const n = f.key === 'all' ? total : counts[f.key] ?? 0;
          const active = filter === f.key;
          return (
            <Link
              key={f.key}
              href={f.key === 'all' ? '/marketing/today' : `/marketing/today?channel=${f.key}`}
              className={cn(
                'inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full text-sm font-semibold border motion-safe:transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                active
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white text-neutral-600 border-neutral-200 hover:border-brand-300',
              )}
            >
              {f.label}
              {f.key !== 'all' && <span className={cn('tabular-nums', active ? 'text-white/80' : 'text-neutral-600')}>{n}</span>}
            </Link>
          );
        })}
      </div>

      {renderedTotal === 0 ? (
        <Card className="p-10 text-center text-neutral-500">
          <div className="text-2xl mb-2">🎉</div>
          Nothing pending{filter !== 'all' ? ' on this channel' : ''}. Add a task above, or let email autopilot keep running.
        </Card>
      ) : (
        <div className="space-y-6">
          {DATE_ORDER.map((bk) => {
            const items = buckets[bk];
            if (!items.length) return null;

            // The "ready" pool is grouped by channel with a soft cap; everything else is a flat dated list.
            if (bk === 'ready') {
              const groups = READY_GROUP_ORDER
                .map((g) => ({ g, list: items.filter((i) => i.ch === g) }))
                .filter((x) => x.list.length);
              return (
                <section key={bk}>
                  <h2 className="text-xs font-bold uppercase tracking-wide text-neutral-500 mb-2">{DATE_BUCKET_LABEL[bk]}</h2>
                  <div className="space-y-4">
                    {groups.map(({ g, list }) => {
                      const m = channelMeta(g);
                      const isOutreach = g !== 'task';
                      const quota = READY_DAILY[g] ?? READY_CAP_DEFAULT;
                      const doneToday = isOutreach ? (sentToday[g] ?? 0) : 0;
                      const remaining = isOutreach ? Math.max(0, quota - doneToday) : quota;
                      const expanded = showAll && filter === g;
                      const shown = expanded ? list : list.slice(0, remaining);
                      return (
                        <div key={g}>
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className={`inline-flex items-center justify-center w-5 h-5 rounded text-xs font-bold border ${m.accent}`}>{m.icon}</span>
                            <span className="text-xs font-semibold text-neutral-600">{m.label}</span>
                            <span className="text-xs text-neutral-600">
                              · {expanded || !isOutreach ? `${list.length} ready` : `${doneToday}/${quota} done today`}
                            </span>
                            {m.focusHref && (
                              <Link href={m.focusHref} className="ml-auto text-xs text-brand-700 hover:underline">focused view →</Link>
                            )}
                          </div>
                          {shown.length > 0 ? (
                            <>
                              <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-100">
                                {shown.map(renderRow)}
                              </ul>
                              {!expanded && list.length > shown.length && (
                                <div className="mt-1 text-xs text-neutral-600">
                                  {shown.length} left for today · {list.length} in backlog —{' '}
                                  <Link href={`/marketing/today?channel=${g}&all=1`} className="text-brand-700 hover:underline">show all</Link>
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="flex items-center gap-2 px-3 py-2.5 text-sm text-emerald-700 bg-emerald-50/60 border border-emerald-100 rounded-xl">
                              ✓ {m.label} done for today{doneToday ? ` — ${doneToday} sent` : ''}.
                              {list.length > 0 && (
                                <Link href={`/marketing/today?channel=${g}&all=1`} className="ml-auto text-brand-700 hover:underline">do more →</Link>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            }

            return (
              <section key={bk}>
                <h2 className={cn('text-xs font-bold uppercase tracking-wide mb-2', bk === 'overdue' ? 'text-red-600' : 'text-neutral-500')}>
                  {DATE_BUCKET_LABEL[bk]} <span className="text-neutral-600 font-normal">· {items.length}</span>
                </h2>
                <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-100 bg-white">
                  {items.map(renderRow)}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
