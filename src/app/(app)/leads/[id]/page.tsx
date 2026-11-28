import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { TouchKind, TouchStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { cn } from '@/lib/cn';
import { LeadStatusBadge } from '../LeadStatusBadge';
import { LeadStatusControl } from '../LeadStatusControl';
import { convertLeadToClient, updateTouch, updateLead, setAutopilot, setLinkedinAccepted, setAmbassador, markTouchSent, skipTouch } from '../actions';
import { SendTouchButton } from './SendTouchButton';
import { ComposeBox } from './ComposeBox';
import { AddTaskForm } from '../../marketing/AddTaskForm';
import { TaskRow } from '../../marketing/AgendaRow';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { SkipTouchButton } from '../SkipTouchButton';

export const dynamic = 'force-dynamic';

const KIND_LABEL: Record<TouchKind, string> = {
  COLD_1: 'Email #1 — cold',
  FOLLOWUP_2: 'Email follow-up #2',
  FOLLOWUP_3: 'Email follow-up #3',
  LI_CONNECT: 'LinkedIn — connection request',
  LI_DM_1: 'LinkedIn — message #1 (after accept)',
  LI_DM_2: 'LinkedIn — message #2',
  IG_DM_1: 'Instagram — message #1',
  IG_DM_2: 'Instagram — message #2',
  WA_MSG_1: 'WhatsApp — message #1',
  WA_MSG_2: 'WhatsApp — message #2',
  AMBASSADOR: '⭐ Chef Ambassador — invitation',
  OTHER: 'Message',
};
const KIND_ORDER: Record<TouchKind, number> = { AMBASSADOR: -1, COLD_1: 0, FOLLOWUP_2: 1, FOLLOWUP_3: 2, LI_CONNECT: 3, LI_DM_1: 4, LI_DM_2: 5, IG_DM_1: 6, IG_DM_2: 7, WA_MSG_1: 8, WA_MSG_2: 9, OTHER: 10 };
const TOUCH_CLASS: Record<TouchStatus, string> = {
  PLANNED: 'bg-amber-50 text-amber-800',
  SENT: 'bg-brand-50 text-brand-800',
  SKIPPED: 'bg-neutral-100 text-neutral-500',
};

function fmt(d: Date | null | undefined, withTime = true) {
  if (!d) return null;
  return new Date(d).toLocaleString('en-GB', {
    timeZone: 'Europe/Brussels',
    day: '2-digit', month: 'short', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      touches: { include: { sentBy: { select: { name: true } } } },
      tasks: { where: { done: false }, orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }] },
    },
  });
  if (!lead) notFound();

  const touches = [...lead.touches].sort(
    (a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
      (a.scheduledFor?.getTime() ?? 0) - (b.scheduledFor?.getTime() ?? 0),
  );

  return (
    <div>
      <PageHeader
        title={lead.venue || lead.name}
        subtitle={[lead.segment.replace('_', ' '), lead.city, lead.language?.toUpperCase()].filter(Boolean).join(' · ')}
        actions={<Link href="/leads" className="inline-flex items-center min-h-11 px-2 rounded text-sm text-neutral-600 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">← All leads</Link>}
      />

      {/* Lead summary + inline editor */}
      <Card className="p-5 mb-5">
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <LeadStatusBadge status={lead.status} />
          <LeadStatusControl id={lead.id} status={lead.status} />
          <form action={setAutopilot}>
            <input type="hidden" name="id" value={lead.id} />
            <input type="hidden" name="on" value={lead.autopilot ? '0' : '1'} />
            <button
              type="submit"
              title="When on, cron sends this lead's due emails automatically"
              aria-pressed={lead.autopilot}
              className={cn('inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full text-sm font-medium border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                lead.autopilot ? 'bg-brand-50 border-brand-300 text-brand-800' : 'bg-white border-gray-200 text-gray-700 hover:border-brand-300')}
            >
              <span className={cn('w-2 h-2 rounded-full', lead.autopilot ? 'bg-brand-500' : 'bg-gray-300')} />
              Autopilot {lead.autopilot ? 'on' : 'off'}
            </button>
          </form>
          {lead.linkedinUrl && (
            <form action={setLinkedinAccepted}>
              <input type="hidden" name="id" value={lead.id} />
              <input type="hidden" name="on" value={lead.linkedinAccepted ? '0' : '1'} />
              <button
                type="submit"
                title="Toggle once the LinkedIn connection request has been accepted"
                aria-pressed={lead.linkedinAccepted}
                className={cn('inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full text-sm font-medium border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                  lead.linkedinAccepted ? 'bg-[#0a66c2]/10 border-[#0a66c2]/40 text-[#0a66c2]' : 'bg-white border-gray-200 text-gray-700 hover:border-[#0a66c2]')}
              >
                <span className={cn('w-2 h-2 rounded-full', lead.linkedinAccepted ? 'bg-[#0a66c2]' : 'bg-gray-300')} />
                LinkedIn {lead.linkedinAccepted ? 'accepted' : 'awaiting'}
              </button>
            </form>
          )}
          <form action={setAmbassador}>
            <input type="hidden" name="id" value={lead.id} />
            <input type="hidden" name="on" value={lead.isAmbassador ? '0' : '1'} />
            <button
              type="submit"
              title="Mark this lead as a Chef Ambassador candidate (bespoke pitch)"
              aria-pressed={lead.isAmbassador}
              className={cn('inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full text-sm font-medium border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                lead.isAmbassador ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-white border-gray-200 text-gray-700 hover:border-amber-300')}
            >
              <span aria-hidden="true">⭐</span> Ambassador {lead.isAmbassador ? 'on' : 'off'}
            </button>
          </form>
          {lead.convertedToClientId ? (
            <Link href={`/clients/${lead.convertedToClientId}/edit`} className="inline-flex items-center min-h-11 px-2 rounded text-sm text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">View client →</Link>
          ) : (
            <form action={convertLeadToClient}>
              <input type="hidden" name="id" value={lead.id} />
              <SubmitButton variant="secondary" pendingLabel="Converting…">
                Convert to client
              </SubmitButton>
            </form>
          )}
        </div>

        <form action={updateLead} className="grid sm:grid-cols-2 gap-3">
          <input type="hidden" name="id" value={lead.id} />
          <label className="text-sm text-neutral-700">Contact name
            <input name="name" defaultValue={lead.name} className="mt-1 w-full h-11 px-3 rounded-lg border border-neutral-300 text-[15px] placeholder:text-neutral-500 focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" /></label>
          <label className="text-sm text-neutral-700">Venue
            <input name="venue" defaultValue={lead.venue ?? ''} className="mt-1 w-full h-11 px-3 rounded-lg border border-neutral-300 text-[15px] placeholder:text-neutral-500 focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" /></label>
          <label className="text-sm text-neutral-700">Email
            <input name="email" defaultValue={lead.email ?? ''} placeholder="name@domain.com" className="mt-1 w-full h-11 px-3 rounded-lg border border-neutral-300 text-[15px] placeholder:text-neutral-500 focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" /></label>
          <label className="text-sm text-neutral-700">Phone
            <input name="phone" defaultValue={lead.phone ?? ''} className="mt-1 w-full h-11 px-3 rounded-lg border border-neutral-300 text-[15px] placeholder:text-neutral-500 focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" /></label>
          <label className="text-sm text-neutral-700">City
            <input name="city" defaultValue={lead.city ?? ''} className="mt-1 w-full h-11 px-3 rounded-lg border border-neutral-300 text-[15px] placeholder:text-neutral-500 focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" /></label>
          <label className="text-xs text-neutral-500 sm:col-span-2">LinkedIn profile / search URL
            <input name="linkedinUrl" defaultValue={lead.linkedinUrl ?? ''} placeholder="https://www.linkedin.com/in/…" className="mt-1 w-full h-11 px-3 rounded-lg border border-neutral-300 text-[15px] placeholder:text-neutral-500 focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" /></label>
          <label className="text-xs text-neutral-500 sm:col-span-2">Instagram handle
            <input name="instagramHandle" defaultValue={lead.instagramHandle ?? ''} placeholder="@chefname or chefname" className="mt-1 w-full h-11 px-3 rounded-lg border border-neutral-300 text-[15px] placeholder:text-neutral-500 focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" /></label>
          <label className="text-xs text-neutral-500 sm:col-span-2">Notes
            <textarea name="notes" defaultValue={lead.notes ?? ''} rows={2} className="mt-1 w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" /></label>
          <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
            <SubmitButton variant="secondary" pendingLabel="Saving…">Save contact</SubmitButton>
            <span className="text-xs text-neutral-600">{lead.source}{!lead.email && ' · add an email to enable sending & autopilot'}</span>
          </div>
        </form>
      </Card>

      {/* Reach out now — manual compose on any channel */}
      <h2 className="font-display text-lg font-bold text-gray-900 mb-3">Reach out now</h2>
      <Card className="p-5 mb-6">
        <ComposeBox
          leadId={lead.id}
          email={lead.email}
          linkedinUrl={lead.linkedinUrl}
          instagramHandle={lead.instagramHandle}
          phone={lead.phone}
        />
      </Card>

      {/* Tasks / reminders for this lead */}
      <h2 className="font-display text-lg font-bold text-gray-900 mb-3">Tasks</h2>
      <Card className="p-4 mb-6">
        <div className="mb-3"><AddTaskForm leadId={lead.id} /></div>
        {lead.tasks.length === 0 ? (
          <p className="text-sm text-neutral-500">No open tasks. Add a reminder above.</p>
        ) : (
          <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-100">
            {lead.tasks.map((t) => <TaskRow key={t.id} task={t} />)}
          </ul>
        )}
      </Card>

      {/* Outreach touches */}
      <h2 className="font-display text-lg font-bold text-gray-900 mb-3">Outreach</h2>
      {touches.length === 0 ? (
        <Card className="p-8 text-center text-neutral-500">No emails planned for this lead.</Card>
      ) : (
        <div className="space-y-4">
          {touches.map((t) => (
            <Card key={t.id} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-gray-900">{KIND_LABEL[t.kind]}</span>
                  <span className={cn('inline-flex px-2 py-0.5 rounded-full text-xs font-medium uppercase tracking-wide', TOUCH_CLASS[t.status])}>{t.status}</span>
                </div>
                <div className="text-sm text-neutral-700">
                  {t.status === 'SENT'
                    ? <>Sent {fmt(t.sentAt)}{t.sentBy?.name ? ` · ${t.sentBy.name}` : ''}</>
                    : t.scheduledFor ? <>Scheduled {fmt(t.scheduledFor)}</> : null}
                </div>
              </div>
              {t.status === 'PLANNED' ? (
                <>
                  <form action={updateTouch} className="space-y-2 mb-3">
                    <input type="hidden" name="id" value={t.id} />
                    <label htmlFor={`touch-subject-${t.id}`} className="sr-only">Subject</label>
                    <input id={`touch-subject-${t.id}`} name="subject" defaultValue={t.subject} className="w-full min-h-11 px-3 py-2 rounded-lg border border-neutral-300 text-[15px] font-medium focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" />
                    <label htmlFor={`touch-body-${t.id}`} className="sr-only">Message</label>
                    <textarea id={`touch-body-${t.id}`} name="body" defaultValue={t.body} rows={12} className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-[15px] leading-relaxed focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" />
                    <div className="flex flex-wrap items-center gap-2">
                      <label htmlFor={`touch-when-${t.id}`} className="sr-only">Send at</label>
                      <input id={`touch-when-${t.id}`} type="datetime-local" name="scheduledFor" className="h-11 px-3 rounded-lg border border-neutral-300 text-sm focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" />
                      <SubmitButton variant="secondary" pendingLabel="Saving…">Save draft</SubmitButton>
                      <span className="text-xs text-neutral-600 max-w-prose">Save before sending. An empty date keeps {fmt(t.scheduledFor) ?? 'it unscheduled'}.</span>
                    </div>
                  </form>
                  {t.channel === 'linkedin' ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {lead.linkedinUrl
                        ? <a href={lead.linkedinUrl} target="_blank" rel="noreferrer" className="inline-flex items-center min-h-11 px-4 rounded-full text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 bg-[#0a66c2] hover:opacity-90">Open LinkedIn →</a>
                        : <span className="text-xs text-amber-700">Add a LinkedIn URL above to open the profile.</span>}
                      <form action={markTouchSent}><input type="hidden" name="id" value={t.id} /><SubmitButton variant="secondary" pendingLabel="Saving…">Mark as sent</SubmitButton></form>
                      <form action={skipTouch}><input type="hidden" name="id" value={t.id} /><SkipTouchButton /></form>
                    </div>
                  ) : t.channel === 'instagram' ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {lead.instagramHandle
                        ? <a href={`https://www.instagram.com/${lead.instagramHandle.replace(/^@/, '')}/`} target="_blank" rel="noreferrer" className="inline-flex items-center min-h-11 px-4 rounded-full text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 bg-gradient-to-br from-purple-600 via-pink-500 to-orange-400 hover:opacity-90">Open Instagram →</a>
                        : <span className="text-xs text-amber-700">Add an Instagram handle above to open the profile.</span>}
                      <form action={markTouchSent}><input type="hidden" name="id" value={t.id} /><SubmitButton variant="secondary" pendingLabel="Saving…">Mark as sent</SubmitButton></form>
                      <form action={skipTouch}><input type="hidden" name="id" value={t.id} /><SkipTouchButton /></form>
                    </div>
                  ) : t.channel === 'whatsapp' ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {lead.phone
                        ? <a href={`https://wa.me/${lead.phone.replace(/[^0-9]/g, '')}`} target="_blank" rel="noreferrer" className="inline-flex items-center min-h-11 px-4 rounded-full text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 bg-[#25D366] hover:opacity-90">Open WhatsApp →</a>
                        : <span className="text-xs text-amber-700">Add a phone number above to enable WhatsApp.</span>}
                      <form action={markTouchSent}><input type="hidden" name="id" value={t.id} /><SubmitButton variant="secondary" pendingLabel="Saving…">Mark as sent</SubmitButton></form>
                      <form action={skipTouch}><input type="hidden" name="id" value={t.id} /><SkipTouchButton /></form>
                    </div>
                  ) : (
                    lead.email
                      ? <SendTouchButton id={t.id} to={lead.email} subject={t.subject} />
                      : <p className="text-xs text-amber-700">Add an email to this lead to send from the dashboard.</p>
                  )}
                </>
              ) : (
                <>
                  <div className="text-sm font-medium text-gray-800 mb-1">{t.subject}</div>
                  <pre className="text-sm text-neutral-600 whitespace-pre-wrap font-sans leading-relaxed">{t.body}</pre>
                </>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
