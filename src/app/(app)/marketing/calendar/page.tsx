import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { mondayOf } from '@/lib/date';
import { bucketOfTouch, channelMeta, dayKey } from '@/lib/marketing';
import { MarketingNav } from '../MarketingNav';
import { MARKETING_TASK_WHERE } from '@/lib/task-scope';

export const dynamic = 'force-dynamic';

type Chip = { id: string; channel: string; label: string; href?: string; auto?: boolean };

const DAY = 86400000;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CELL_CAP = 3;

function ym(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string }>;
}) {
  const sp = await searchParams;
  const valid = typeof sp.m === 'string' && /^\d{4}-\d{2}$/.test(sp.m);
  const base = valid ? new Date(`${sp.m}-01T00:00:00`) : new Date();
  const year = base.getFullYear();
  const month = base.getMonth();

  const monthStart = new Date(year, month, 1);
  const monthEnd = new Date(year, month + 1, 0);
  const gridStart = mondayOf(monthStart);
  const gridEnd = new Date(mondayOf(monthEnd));
  gridEnd.setDate(gridEnd.getDate() + 6);
  gridEnd.setHours(23, 59, 59, 999);

  const [touches, tasks] = await Promise.all([
    prisma.leadTouch.findMany({
      where: {
        status: 'PLANNED',
        scheduledFor: { gte: gridStart, lte: gridEnd },
        lead: { status: { notIn: ['WON', 'LOST'] } },
        OR: [
          { kind: 'AMBASSADOR' },
          { channel: 'linkedin', kind: 'LI_CONNECT' },
          { channel: 'linkedin', kind: { in: ['LI_DM_1', 'LI_DM_2'] }, lead: { linkedinAccepted: true } },
          { channel: 'instagram' },
          { channel: 'whatsapp' },
          { channel: 'email', kind: { in: ['COLD_1', 'FOLLOWUP_2', 'FOLLOWUP_3', 'OTHER'] }, lead: { autopilot: false, email: { not: null } } },
          // Autopilot emails — shown for visibility, marked ⚙ (cron sends them).
          { channel: 'email', kind: { in: ['COLD_1', 'FOLLOWUP_2', 'FOLLOWUP_3'] }, lead: { autopilot: true, email: { not: null } } },
        ],
      },
      include: { lead: true },
      take: 1000,
    }),
    prisma.task.findMany({
      // Outreach tasks only — the office half of the Task table belongs to
      // /tasks (src/lib/task-scope.ts).
      where: { done: false, dueAt: { gte: gridStart, lte: gridEnd }, ...MARKETING_TASK_WHERE },
      include: { lead: true },
      take: 500,
    }),
  ]);

  // Group chips by local day.
  const byDay = new Map<string, Chip[]>();
  const push = (date: Date, chip: Chip) => {
    const k = dayKey(date);
    const arr = byDay.get(k) ?? [];
    arr.push(chip);
    byDay.set(k, arr);
  };
  for (const t of touches) {
    if (!t.scheduledFor) continue;
    push(t.scheduledFor, {
      id: `t-${t.id}`,
      channel: bucketOfTouch(t.kind, t.channel) ?? 'email',
      label: t.lead.venue ?? t.lead.name,
      href: `/leads/${t.leadId}`,
      auto: t.channel === 'email' && t.lead.autopilot,
    });
  }
  for (const t of tasks) {
    if (!t.dueAt) continue;
    push(t.dueAt, {
      id: `k-${t.id}`,
      channel: t.channel ?? 'task',
      label: t.title,
      href: t.lead ? `/leads/${t.lead.id}` : undefined,
    });
  }

  // Build day cells.
  const todayKey = dayKey(new Date());
  const totalDays = Math.round((gridEnd.getTime() - gridStart.getTime()) / DAY) + 1;
  const days: Date[] = [];
  for (let i = 0; i < totalDays; i++) days.push(new Date(gridStart.getTime() + i * DAY));

  const prev = ym(new Date(year, month - 1, 1));
  const next = ym(new Date(year, month + 1, 1));
  const monthLabel = monthStart.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const navBtn =
  'inline-flex items-center min-h-11 px-4 rounded-full text-sm font-semibold border border-neutral-200 text-neutral-700 hover:border-brand-400 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2';

  return (
    <div>
      <PageHeader title="Calendar" subtitle="Scheduled outreach and tasks, by day." />
      <MarketingNav />

      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="font-display text-lg font-bold text-gray-900">{monthLabel}</h2>
        <div className="flex items-center gap-1.5">
          <Link href={`/marketing/calendar?m=${prev}`} className={navBtn}>← Prev</Link>
          <Link href="/marketing/calendar" className={navBtn}>Today</Link>
          <Link href={`/marketing/calendar?m=${next}`} className={navBtn}>Next →</Link>
        </div>
      </div>

      <Card className="p-2 sm:p-3">
        <div className="grid grid-cols-7 gap-px mb-1">
          {WEEKDAYS.map((d) => (
            <div key={d} className="text-xs font-semibold uppercase tracking-wide text-neutral-600 text-center py-1">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((d) => {
            const k = dayKey(d);
            const chips = byDay.get(k) ?? [];
            const inMonth = d.getMonth() === month;
            const isToday = k === todayKey;
            const shown = chips.slice(0, CELL_CAP);
            return (
              <div
                key={k}
                className={cn(
                  'min-h-[84px] rounded-lg border p-1.5 flex flex-col',
                  inMonth ? 'bg-white border-neutral-100' : 'bg-neutral-50/60 border-transparent',
                  isToday && 'ring-2 ring-brand-400',
                )}
              >
                <div className={cn('text-xs font-semibold mb-1', isToday ? 'text-brand-700' : inMonth ? 'text-neutral-500' : 'text-neutral-500')}>
                  {d.getDate()}
                </div>
                <div className="space-y-1">
                  {shown.map((c) => {
                    const m = channelMeta(c.channel);
                    const inner = (
                      <span
                        className={cn('flex items-center gap-1 px-1 py-0.5 rounded text-xs font-medium border truncate', m.accent, c.auto && 'opacity-60')}
                        title={c.auto ? 'Auto-sent by email autopilot' : undefined}
                      >
                        <span className="shrink-0">{c.auto ? '⚙' : m.icon}</span>
                        <span className="truncate">{c.label}</span>
                      </span>
                    );
                    return c.href ? (
                      <Link key={c.id} href={c.href} className="block hover:opacity-80">{inner}</Link>
                    ) : (
                      <div key={c.id}>{inner}</div>
                    );
                  })}
                  {chips.length > shown.length && (
                    <div className="text-xs text-neutral-600 pl-1">+{chips.length - shown.length} more</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <p className="text-xs text-neutral-600 mt-3">
        <span className="opacity-60">⚙</span> = email autopilot sends it automatically. Only dated items appear here;
        undated outreach (sent by hand at your own pace) lives under{' '}
        <Link href="/marketing/today" className="text-brand-700 hover:underline">Today → Ready to send</Link>.
      </p>
    </div>
  );
}
