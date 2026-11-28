import Link from 'next/link';
import type { Lead, LeadTouch, Task } from '@prisma/client';
import { toggleTaskDone, deleteTask } from '../leads/actions';
import { channelMeta, bucketOfTouch, TOUCH_ACTION, igUrl, waUrl, fmtDay } from '@/lib/marketing';
import { ActionModal, type RowAction } from './ActionModal';
import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { SubmitButton } from '@/components/ui/SubmitButton';

export type TouchWithLead = LeadTouch & { lead: Lead };
export type TaskWithLead = Task & { lead?: Lead | null };

function ChannelIcon({ channel }: { channel: string }) {
  const m = channelMeta(channel);
  return (
    <span aria-hidden="true" className={`inline-flex items-center justify-center w-6 h-6 rounded text-xs font-bold border shrink-0 ${m.accent}`}>
      {m.icon}
    </span>
  );
}

// 44 px floor on every control in these rows: the whole marketing workflow is
// done one-handed at a stand, and "Done" and "delete" sit in the same row —
// two 28 px targets 8 px apart are one target, and one of them was an
// unconfirmed permanent delete. (ui-guidelines §4, §8)
const openBtn =
  'inline-flex items-center min-h-11 px-4 rounded-full text-sm font-semibold border border-neutral-200 text-neutral-700 hover:border-brand-400 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2';

export function TouchRow({ touch: t }: { touch: TouchWithLead }) {
  const l = t.lead;
  const fb = bucketOfTouch(t.kind, t.channel) ?? 'email';
  const open =
    fb === 'linkedin' ? l.linkedinUrl
    : fb === 'instagram' ? igUrl(l.instagramHandle)
    : fb === 'whatsapp' ? waUrl(l.phone, t.body)
    : null;
  // Autopilot emails are sent by the cron — show them read-only.
  const auto = fb === 'email' && l.autopilot;
  // Recommended photo to attach — for DMs/messages and the LinkedIn InMail option (not the plain invite or email).
  const DM_KINDS = ['LI_DM_1', 'LI_DM_2', 'IG_DM_1', 'IG_DM_2', 'WA_MSG_1', 'WA_MSG_2'];
  const image = DM_KINDS.includes(t.kind) || t.kind === 'LI_CONNECT' ? 'https://fitotech.lu/images/m60-chef.png' : null;

  // For a LinkedIn connection request, also offer an "InMail" full-pitch variant (Sales Navigator):
  // the same personalised note minus the "let's connect" close, plus a soft CTA + link.
  let altText: string | null = null;
  let altLabel: string | null = null;
  if (t.kind === 'LI_CONNECT') {
    const lang = l.language === 'en' || l.language === 'de' ? l.language : 'fr';
    const cta = {
      fr: ' Ouvert à un essai gratuit de 30 jours dans votre cuisine, sans engagement ? La page : https://fitotech.lu/fr/m60',
      en: ' Open to a free 30-day trial in your kitchen, no commitment? One-pager: https://fitotech.lu/m60',
      de: ' Offen für einen kostenlosen 30-Tage-Test in Ihrer Küche, unverbindlich? Mehr: https://fitotech.lu/de/m60',
    }[lang];
    const base = t.body
      .replace(/\s*Ravi de me connecter\s*!?\s*$/i, '')
      .replace(/\s*Would love to connect\s*!?\s*$/i, '')
      .replace(/\s*Freue mich auf die Verbindung\s*!?\s*$/i, '')
      .trim();
    altText = base + cta;
    altLabel = 'InMail — full pitch';
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
      <div className="flex items-center gap-2 min-w-0">
        <ChannelIcon channel={fb} />
        <div className="min-w-0">
          <Link href={`/leads/${l.id}`} className="text-sm font-medium text-gray-900 hover:text-brand-700">
            {l.venue ?? l.name}
          </Link>
          <span className="ml-2 text-xs uppercase text-neutral-600">{l.language}</span>
          <span className="ml-2 text-xs text-neutral-600">· {TOUCH_ACTION[t.kind]}</span>
          {t.scheduledFor && <span className="ml-2 text-xs text-neutral-600">· {fmtDay(t.scheduledFor)}</span>}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {auto ? (
          <span
            className="inline-flex items-center gap-1 min-h-11 px-4 rounded-full text-sm font-medium text-neutral-600 bg-neutral-50 border border-neutral-200"
          >
            <span aria-hidden="true">⚙</span> Sent by autopilot
          </span>
        ) : (
          <ActionModal
            action={{
              touchId: t.id,
              bucket: fb,
              leadName: l.venue ?? l.name,
              leadEmail: l.email,
              subject: t.subject,
              body: t.body,
              openUrl: open,
              image,
              altText,
              altLabel,
            }}
          />
        )}
      </div>
    </li>
  );
}

export function TaskRow({ task, action }: { task: TaskWithLead; action?: RowAction }) {
  const ch = task.channel ?? 'task';
  const m = channelMeta(ch);
  const leadHref = task.lead ? `/leads/${task.lead.id}` : null;

  // Where the task's action takes you + a short "what to do" hint, by channel.
  let actionHref: string | null = null;
  let actionLabel = '';
  let hint = '';
  if (ch === 'linkedin' || ch === 'instagram' || ch === 'whatsapp') {
    actionHref = `/marketing/today?channel=${ch}`;
    actionLabel = `Open ${m.label} →`;
    hint =
      ch === 'linkedin'
        ? 'Click → opens today’s LinkedIn batch (~6). For each: open the profile, copy the ready draft, send, then “Mark sent”.'
        : ch === 'instagram'
        ? 'Click → opens today’s Instagram batch (~8). For each: open the profile, copy the ready draft, send, then “Mark sent”.'
        : 'Click → opens today’s WhatsApp batch. Open the chat with the draft ready, send, then “Mark sent”.';
  } else if (leadHref && (ch === 'ambassador' || ch === 'email')) {
    actionHref = leadHref;
    actionLabel = 'Open & send →';
    hint = action
      ? 'Click → the ready email pops up. Read it and press “Send email now” — this task closes itself.'
      : ch === 'ambassador'
      ? 'Click → opens the lead. Send the invite from the outreach list (“Send”), or write a note in “Reach out now”.'
      : 'Click → opens the lead. Email it or log the message from “Reach out now”.';
  } else if (leadHref) {
    actionHref = leadHref;
    actionLabel = 'Open lead →';
  }

  // Hide the internal week marker (e.g. "[wk-2026-06-08]") from the UI.
  const cleanNotes = task.notes?.replace(/\s*\[wk-[\d-]+\]\s*/g, ' ').trim();

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
      <div className="flex items-center gap-2 min-w-0">
        <ChannelIcon channel={ch} />
        <div className="min-w-0">
          {actionHref ? (
            <Link href={actionHref} className="text-sm font-medium text-gray-900 hover:text-brand-700">{task.title}</Link>
          ) : (
            <span className="text-sm font-medium text-gray-900">{task.title}</span>
          )}
          {task.lead && (
            <Link href={`/leads/${task.lead.id}`} className="ml-2 text-xs text-brand-700 hover:underline">
              {task.lead.venue ?? task.lead.name}
            </Link>
          )}
          {task.dueAt && <span className="ml-2 text-xs text-neutral-600">· {fmtDay(task.dueAt)}</span>}
          {hint && <span className="block text-xs text-neutral-600 mt-0.5">↳ {hint}</span>}
          {cleanNotes && <span className="block text-xs text-neutral-600 truncate max-w-md">{cleanNotes}</span>}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {action ? (
          <ActionModal action={action} triggerLabel="Open & send →" />
        ) : actionHref ? (
          <Link href={actionHref} className={openBtn}>{actionLabel}</Link>
        ) : null}
        <form action={toggleTaskDone}>
          <input type="hidden" name="id" value={task.id} />
          <input type="hidden" name="done" value="1" />
          <SubmitButton pendingLabel="Marking done…">Done</SubmitButton>
        </form>
        <form action={deleteTask}>
          <input type="hidden" name="id" value={task.id} />
          <ConfirmSubmitButton
            variant="secondary"
            title="Delete this task?"
            consequence={
              <>
                The task &ldquo;<strong className="font-semibold">{task.title}</strong>&rdquo; is
                removed from the agenda for good.{' '}
                <strong className="font-semibold">This cannot be undone.</strong> Press{' '}
                <strong className="font-semibold">Done</strong> instead if you have just finished it.
              </>
            }
            confirmLabel="Delete task"
            cancelLabel="Keep the task"
            pendingLabel="Deleting…"
          >
            Delete
          </ConfirmSubmitButton>
        </form>
      </div>
    </li>
  );
}
