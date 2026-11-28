// Shared, pure helpers for the Marketing area (agenda + calendar + lead hub + dashboard panel).
// No DB access and no 'use server' — safe to import from any server component.
import type { TouchKind } from '@prisma/client';

// ── Channels ──────────────────────────────────────────────────────────────
// Outreach channels + task-only "channels" (call/visit) + a generic fallback.
export type ChannelKey =
  | 'email' | 'linkedin' | 'instagram' | 'whatsapp' | 'ambassador'
  | 'call' | 'visit' | 'task';

export type ChannelMeta = {
  key: ChannelKey;
  label: string;
  icon: string;
  accent: string;   // chip / badge classes
  dot: string;      // small status-dot bg
  focusHref?: string; // dedicated focused workspace, if any
};

export const CHANNELS: Record<ChannelKey, ChannelMeta> = {
  email:      { key: 'email',      label: 'Email',      icon: '✉',  accent: 'text-brand-700 bg-brand-50 border-brand-200',   dot: 'bg-brand-500' },
  linkedin:   { key: 'linkedin',   label: 'LinkedIn',   icon: 'in', accent: 'text-[#0a66c2] bg-blue-50 border-blue-200',     dot: 'bg-[#0a66c2]', focusHref: '/leads/linkedin' },
  instagram:  { key: 'instagram',  label: 'Instagram',  icon: 'ig', accent: 'text-pink-700 bg-pink-50 border-pink-200',      dot: 'bg-pink-500',  focusHref: '/leads/instagram' },
  whatsapp:   { key: 'whatsapp',   label: 'WhatsApp',   icon: 'wa', accent: 'text-[#1da851] bg-emerald-50 border-emerald-200', dot: 'bg-[#25D366]', focusHref: '/leads/whatsapp' },
  ambassador: { key: 'ambassador', label: 'Ambassador', icon: '⭐', accent: 'text-amber-700 bg-amber-50 border-amber-200',    dot: 'bg-amber-500' },
  call:       { key: 'call',       label: 'Call',       icon: '📞', accent: 'text-indigo-700 bg-indigo-50 border-indigo-200', dot: 'bg-indigo-500' },
  visit:      { key: 'visit',      label: 'Visit',      icon: '📍', accent: 'text-teal-700 bg-teal-50 border-teal-200',       dot: 'bg-teal-500' },
  task:       { key: 'task',       label: 'Task',       icon: '•',  accent: 'text-neutral-600 bg-neutral-50 border-neutral-200', dot: 'bg-neutral-400' },
};

export function channelMeta(key: string | null | undefined): ChannelMeta {
  if (key && key in CHANNELS) return CHANNELS[key as ChannelKey];
  return CHANNELS.task;
}

// Which outreach bucket a planned touch belongs to (channel as the user thinks of it).
export type OutreachBucket = 'ambassador' | 'linkedin' | 'instagram' | 'whatsapp' | 'email';

export function bucketOfTouch(kind: TouchKind, channel: string): OutreachBucket | null {
  if (kind === 'AMBASSADOR') return 'ambassador';
  if (channel === 'linkedin') return 'linkedin';
  if (channel === 'instagram') return 'instagram';
  if (channel === 'whatsapp') return 'whatsapp';
  if (channel === 'email') return 'email';
  return null;
}

// Lowest = earliest in a sequence. Used to pick the NEXT action per (lead, bucket).
export const TOUCH_ORDER: Record<TouchKind, number> = {
  AMBASSADOR: -1, COLD_1: 0, FOLLOWUP_2: 1, FOLLOWUP_3: 2,
  LI_CONNECT: 3, LI_DM_1: 4, LI_DM_2: 5, IG_DM_1: 6, IG_DM_2: 7,
  WA_MSG_1: 8, WA_MSG_2: 9, OTHER: 10,
};

// Short, human action label for a touch.
export const TOUCH_ACTION: Record<TouchKind, string> = {
  AMBASSADOR: 'Ambassador invite', COLD_1: 'Cold email', FOLLOWUP_2: 'Follow-up #2', FOLLOWUP_3: 'Follow-up #3',
  LI_CONNECT: 'Connection request', LI_DM_1: 'DM #1', LI_DM_2: 'DM #2', IG_DM_1: 'DM #1', IG_DM_2: 'DM #2',
  WA_MSG_1: 'Message #1', WA_MSG_2: 'Message #2', OTHER: 'Message',
};

// ── Date bucketing ──────────────────────────────────────────────────────────
export type DateBucket = 'overdue' | 'today' | 'tomorrow' | 'week' | 'later' | 'ready';

export const DATE_BUCKET_LABEL: Record<DateBucket, string> = {
  overdue: 'Overdue', today: 'Today', tomorrow: 'Tomorrow',
  week: 'This week', later: 'Later', ready: 'Ready to send · no fixed date',
};

const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

export function dateBucket(when: Date | null | undefined, now: Date = new Date()): DateBucket {
  if (!when) return 'ready';
  const t0 = startOfDay(now).getTime();
  const day = 86400000;
  const w = new Date(when).getTime();
  if (w < t0) return 'overdue';
  if (w < t0 + day) return 'today';
  if (w < t0 + 2 * day) return 'tomorrow';
  if (w < t0 + 7 * day) return 'week';
  return 'later';
}

// ── External-link builders ───────────────────────────────────────────────────
export function igUrl(handle: string | null | undefined): string | null {
  return handle ? `https://www.instagram.com/${handle.replace(/^@/, '')}/` : null;
}

export function waUrl(phone: string | null | undefined, text?: string): string | null {
  const d = (phone ?? '').replace(/[^\d]/g, '');
  if (!d) return null;
  return text ? `https://wa.me/${d}?text=${encodeURIComponent(text)}` : `https://wa.me/${d}`;
}

// ── Formatting (Europe/Brussels, matches the rest of the CRM) ────────────────
export function fmtDay(d: Date | null | undefined): string {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'Europe/Brussels' });
}

export function fmtDayTime(d: Date | null | undefined): string {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-GB', {
    timeZone: 'Europe/Brussels', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

// Local YYYY-MM-DD key for calendar-cell grouping.
export function dayKey(d: Date): string {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
