import Link from 'next/link';
import { InvoiceStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { MobileActionBar } from '@/components/MobilePrimaryAction';
import { centsToEur, gramsToKg } from '@/lib/money';
import { fmtDueDayLux, fmtWeekdayLux, luxDayStart, mondayOf } from '@/lib/date';
import { OFFICE_TASK_WHERE } from '@/lib/task-scope';
import { TASK_PEOPLE_SELECT, taskPerson } from '@/lib/task-people';
import { cn } from '@/lib/cn';

export const dynamic = 'force-dynamic';

// ─────────────────────────────────────────────────────────────────────
// Today — the home screen.
//
// What stood here before was a dashboard: four stat tiles, two "recent"
// lists and a 190-line outreach panel, all of it equally weighted and none of
// it answering the only question somebody opening the app at seven in the
// morning has, which is *what needs me*.
//
// This screen answers that and stops. It is one ranked list. Every line is a
// count, a plain phrase and a link straight to the thing; the first three rows
// of each group are shown so the answer is readable without a second tap. A
// group with nothing in it is not rendered — there are no empty cards here,
// and when nothing at all needs doing the screen says so in one sentence.
//
// Deliberately not here: totals for their own sake, charts, anything that is
// interesting rather than actionable. The month's figures live in the sections
// that own them. The quiet strip at the foot is the single exception, because
// "what did the growing room produce" is a question he asks every day.
// ─────────────────────────────────────────────────────────────────────

/**
 * A cartridge with no explicit harvest date: the CRM records when a cycle
 * started, never when it should end. Ten days is the point at which a
 * microgreens cycle is worth walking over to look at — so the row says the
 * number of days out loud rather than claiming the cartridge is ready.
 */
const CYCLE_CHECK_DAYS = 10;

type Tone = 'danger' | 'attention' | 'calm';

const TONE: Record<Tone, string> = {
  danger: 'text-red-700',
  attention: 'text-amber-700',
  calm: 'text-gray-900',
};

type Item = {
  href: string;
  primary: string;
  meta?: string;
  /** Who the line is for — a task's contact, lead or client. */
  person?: string;
};

type Group = {
  key: string;
  count: number;
  /** Reads after the number: "24 tasks overdue". */
  label: string;
  href: string;
  tone: Tone;
  items: Item[];
};

function Chevron() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0 text-gray-500"
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function AttentionGroup({ group }: { group: Group }) {
  return (
    <li className="py-1">
      <Link
        href={group.href}
        className="flex min-h-11 items-center gap-3 px-4 py-3 active:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 sm:px-6"
      >
        <span
          className={cn(
            'w-10 shrink-0 text-right font-display text-2xl font-bold leading-none tabular-nums',
            TONE[group.tone],
          )}
        >
          {group.count}
        </span>
        <span className="flex-1 text-[15px] font-medium text-gray-900">{group.label}</span>
        <Chevron />
      </Link>

      {group.items.length > 0 && (
        <ul className="pb-1">
          {group.items.map((it) => (
            <li key={it.href + it.primary}>
              <Link
                href={it.href}
                className="flex min-h-11 items-center gap-3 py-2 pl-[4.25rem] pr-4 active:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 sm:pl-[5.25rem] sm:pr-6"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-gray-700">{it.primary}</span>
                  {/* Who it is for, on its own line: at this indent there is no
                      room beside the title on a 390 px screen. */}
                  {it.person && (
                    <span className="block truncate text-xs text-gray-500">{it.person}</span>
                  )}
                </span>
                {it.meta && (
                  <span className="shrink-0 text-xs tabular-nums text-gray-500">{it.meta}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

const QUICK_ACTIONS = [
  { href: '/tasks/new', short: 'Task', long: 'New task' },
  { href: '/contacts/new', short: 'Contact', long: 'New contact' },
  { href: '/measurements/new', short: 'Reading', long: 'Record a reading' },
];

export default async function TodayPage() {
  const user = await requireUser();
  const isAdmin = user.role === 'ADMIN';

  const now = new Date();
  const dayStart = luxDayStart(now);
  const dayEnd = new Date(dayStart.getTime() + 86_400_000);
  const weekStart = mondayOf(now);
  const cycleCutoff = new Date(now.getTime() - CYCLE_CHECK_DAYS * 86_400_000);

  // The same rule as the task list: a task line says who it is for.
  const taskSelect = {
    id: true,
    title: true,
    dueAt: true,
    ...TASK_PEOPLE_SELECT,
    _count: { select: { contacts: true } },
  } as const;

  const [
    overdueTasks,
    overdueTaskCount,
    dueTodayTasks,
    dueTodayCount,
    ordersToPack,
    overdueInvoices,
    draftInvoiceCount,
    newLeadCount,
    readyTouchCount,
    longCycles,
    harvestToday,
    harvestWeek,
    paidThisWeek,
  ] = await Promise.all([
    prisma.task.findMany({
      where: { ...OFFICE_TASK_WHERE, done: false, dueAt: { lt: dayStart } },
      orderBy: [{ dueAt: 'asc' }],
      take: 3,
      select: taskSelect,
    }),
    prisma.task.count({ where: { ...OFFICE_TASK_WHERE, done: false, dueAt: { lt: dayStart } } }),
    prisma.task.findMany({
      where: { ...OFFICE_TASK_WHERE, done: false, dueAt: { gte: dayStart, lt: dayEnd } },
      orderBy: [{ dueAt: 'asc' }],
      take: 3,
      select: taskSelect,
    }),
    prisma.task.count({
      where: { ...OFFICE_TASK_WHERE, done: false, dueAt: { gte: dayStart, lt: dayEnd } },
    }),
    // PAID means the money arrived and nothing has shipped — a box to pack.
    prisma.order.findMany({
      where: { status: 'PAID' },
      orderBy: [{ paidAt: 'asc' }],
      take: 3,
      select: { ref: true, customerName: true, totalCents: true },
    }),
    prisma.invoice.findMany({
      where: { status: InvoiceStatus.SENT, dueAt: { lt: now } },
      orderBy: [{ dueAt: 'asc' }],
      take: 3,
      select: { id: true, number: true, totalCents: true, client: { select: { name: true } } },
    }),
    prisma.invoice.count({ where: { status: InvoiceStatus.DRAFT } }),
    prisma.lead.count({ where: { status: 'NEW' } }),
    isAdmin
      ? prisma.leadTouch.count({
          where: {
            status: 'PLANNED',
            lead: { status: { notIn: ['WON', 'LOST'] } },
            OR: [{ scheduledFor: null }, { scheduledFor: { lte: now } }],
          },
        })
      : Promise.resolve(0),
    prisma.cartridge.count({
      where: { status: 'IN_USE', firstSeenAt: { lt: cycleCutoff } },
    }),
    prisma.harvestRecord.aggregate({
      where: { harvestedAt: { gte: dayStart } },
      _sum: { weightGrams: true },
      _count: { _all: true },
    }),
    prisma.harvestRecord.aggregate({
      where: { harvestedAt: { gte: weekStart } },
      _sum: { weightGrams: true },
    }),
    prisma.order.aggregate({
      where: { status: { in: ['PAID', 'SHIPPED'] }, paidAt: { gte: weekStart } },
      _sum: { totalCents: true },
    }),
  ]);

  const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

  // "Vadim Gabel" or "Vadim Gabel +2" — the same rule as the task list.
  const personLine = (t: Parameters<typeof taskPerson>[0]) => {
    const p = taskPerson(t);
    if (!p) return undefined;
    return p.others > 0 ? `${p.name} +${p.others}` : p.name;
  };

  // Ranked: what hurts if it waits comes first.
  const groups: Group[] = ([
    {
      key: 'overdue',
      count: overdueTaskCount,
      label: `${plural(overdueTaskCount, 'task', 'tasks')} overdue`,
      href: '/tasks',
      tone: 'danger',
      items: overdueTasks.map((t) => ({
        href: `/tasks/${t.id}`,
        primary: t.title,
        person: personLine(t),
        meta: t.dueAt ? fmtDueDayLux(t.dueAt, now) : undefined,
      })),
    },
    {
      key: 'overdue-invoices',
      count: overdueInvoices.length,
      label: `${plural(overdueInvoices.length, 'invoice', 'invoices')} past due`,
      href: '/invoices?f=overdue',
      tone: 'danger',
      items: overdueInvoices.map((i) => ({
        href: `/invoices/${i.id}`,
        primary: `${i.number} · ${i.client.name}`,
        meta: centsToEur(i.totalCents),
      })),
    },
    {
      key: 'due-today',
      count: dueTodayCount,
      label: `${plural(dueTodayCount, 'task', 'tasks')} due today`,
      href: '/tasks',
      tone: 'attention',
      items: dueTodayTasks.map((t) => ({
        href: `/tasks/${t.id}`,
        primary: t.title,
        person: personLine(t),
      })),
    },
    {
      key: 'pack',
      count: ordersToPack.length,
      label: `paid ${plural(ordersToPack.length, 'order', 'orders')} to pack`,
      href: '/orders?status=PAID',
      tone: 'attention',
      items: ordersToPack.map((o) => ({
        href: `/orders/${o.ref}`,
        primary: `${o.ref} · ${o.customerName}`,
        meta: centsToEur(o.totalCents),
      })),
    },
    {
      key: 'outreach',
      count: readyTouchCount,
      label: `outreach ${plural(readyTouchCount, 'message', 'messages')} to send`,
      href: '/marketing/today',
      tone: 'calm',
      items: [],
    },
    {
      key: 'new-leads',
      count: newLeadCount,
      label: `new ${plural(newLeadCount, 'lead', 'leads')} nobody has answered`,
      href: '/leads?status=NEW',
      tone: 'calm',
      items: [],
    },
    {
      key: 'cycles',
      count: longCycles,
      label: `${plural(longCycles, 'cartridge', 'cartridges')} running ${CYCLE_CHECK_DAYS} days or more`,
      href: '/cartridges',
      tone: 'calm',
      items: [],
    },
    {
      key: 'drafts',
      count: draftInvoiceCount,
      label: `draft ${plural(draftInvoiceCount, 'invoice', 'invoices')} not sent`,
      href: '/invoices?f=draft',
      tone: 'calm',
      items: [],
    },
  ] satisfies Group[]).filter((g) => g.count > 0);

  const quickActions = (
    <>
      {QUICK_ACTIONS.map((a) => (
        <Link key={a.href} href={a.href} className="min-w-0 flex-1 md:flex-none">
          {/* px-3 on the phone: three of these share 358 px, and a button that
              will not shrink below its padding pushes the third off-screen. */}
          <Button
            variant="secondary"
            size="lg"
            className="w-full gap-1 px-3 md:h-11 md:gap-2 md:px-5 md:text-[15px]"
          >
            <span aria-hidden="true">+</span>
            <span className="md:hidden">{a.short}</span>
            <span className="hidden md:inline">{a.long}</span>
          </Button>
        </Link>
      ))}
    </>
  );

  return (
    <div>
      <PageHeader
        title="Today"
        subtitle={fmtWeekdayLux(now)}
        actions={<div className="hidden md:flex gap-2">{quickActions}</div>}
      />

      {groups.length === 0 ? (
        <Card className="p-8 sm:p-10">
          <p className="text-base font-medium text-gray-900">Nothing needs you right now.</p>
          <p className="mt-1 max-w-prose text-sm text-gray-600">
            No task is due, every order is out and nobody is waiting on a reply. Anything new
            arrives here on its own.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-gray-100">
            {groups.map((g) => (
              <AttentionGroup key={g.key} group={g} />
            ))}
          </ul>
        </Card>
      )}

      {/* The growing room and the week's takings, quietly, at the foot —
          two facts he asks for daily, not a dashboard. */}
      <div className="mt-6 flex flex-wrap items-baseline gap-x-8 gap-y-3">
        <Link
          href="/harvest"
          className="inline-flex min-h-11 flex-col justify-center rounded-lg px-1 -mx-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <span className="text-xs uppercase tracking-wide text-gray-500">Harvested today</span>
          <span className="font-display text-xl font-bold tabular-nums text-gray-900">
            {gramsToKg(harvestToday._sum.weightGrams ?? 0)}
            <span className="ml-2 text-xs font-normal text-gray-500">
              {harvestToday._count._all} {plural(harvestToday._count._all, 'record', 'records')} ·{' '}
              {gramsToKg(harvestWeek._sum.weightGrams ?? 0)} this week
            </span>
          </span>
        </Link>

        {isAdmin && (
          <Link
            href="/orders"
            className="inline-flex min-h-11 flex-col justify-center rounded-lg px-1 -mx-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <span className="text-xs uppercase tracking-wide text-gray-500">Paid this week</span>
            <span className="font-display text-xl font-bold tabular-nums text-gray-900">
              {centsToEur(paidThisWeek._sum.totalCents ?? 0)}
            </span>
          </Link>
        )}
      </div>

      {/* Phone: the three things he starts standing up, in the thumb zone. */}
      <MobileActionBar>
        <div className="flex gap-2">{quickActions}</div>
      </MobileActionBar>
    </div>
  );
}
