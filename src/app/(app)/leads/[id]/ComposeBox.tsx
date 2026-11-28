'use client';

import { useState } from 'react';
import { composeMessage } from '../actions';
import { igUrl, waUrl } from '@/lib/marketing';
import { Label } from '@/components/ui/Label';
import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';

const CHANNELS = [
  { key: 'email', label: '✉ Email' },
  { key: 'linkedin', label: 'in LinkedIn' },
  { key: 'instagram', label: 'ig Instagram' },
  { key: 'whatsapp', label: 'wa WhatsApp' },
  { key: 'other', label: '• Other' },
] as const;

export function ComposeBox({
  leadId,
  email,
  linkedinUrl,
  instagramHandle,
  phone,
}: {
  leadId: string;
  email: string | null;
  linkedinUrl: string | null;
  instagramHandle: string | null;
  phone: string | null;
}) {
  const [channel, setChannel] = useState<string>('email');
  const [body, setBody] = useState('');

  const isEmail = channel === 'email';
  const open =
    channel === 'linkedin' ? linkedinUrl
    : channel === 'instagram' ? igUrl(instagramHandle)
    : channel === 'whatsapp' ? waUrl(phone, body)
    : null;
  const emailMissing = isEmail && !email;

  const inputCls =
    'w-full min-h-11 px-3 py-2 rounded-lg border border-neutral-300 text-[15px] placeholder:text-neutral-500 focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1';

  return (
    // This form sends a real e-mail. The submit goes through ConfirmSubmitButton,
    // which both confirms the send (naming the recipient) and — via
    // useFormStatus — disables itself and reads "Sending…" while the action is
    // in flight, so a slow connection can no longer produce two e-mails to the
    // same customer out of one impatient double tap. (ui-guidelines §6, §8)
    <form action={composeMessage} className="space-y-3">
      <input type="hidden" name="leadId" value={leadId} />
      <input type="hidden" name="channel" value={channel} />

      <fieldset>
        <legend className="sr-only">Channel</legend>
        <div className="flex flex-wrap items-center gap-2">
          {CHANNELS.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-pressed={channel === c.key}
              onClick={() => setChannel(c.key)}
              className={`inline-flex items-center min-h-11 px-4 rounded-full text-sm font-semibold border motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${
                channel === c.key
                  ? 'bg-brand-700 text-white border-brand-700'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:border-brand-400'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </fieldset>

      {isEmail && (
        <div>
          <Label htmlFor="compose-subject" className="sr-only">
            Subject
          </Label>
          <input id="compose-subject" name="subject" placeholder="Subject" className={inputCls} />
        </div>
      )}
      <div>
        <Label htmlFor="compose-body" className="sr-only">
          {isEmail ? 'Email body' : `${channel} message`}
        </Label>
        <textarea
          id="compose-body"
          name="body"
          required
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={5}
          placeholder={isEmail ? 'Write your email…' : `Write your ${channel} message…`}
          className={`${inputCls} leading-relaxed`}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {open && (
          <a
            href={open}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center min-h-11 px-4 rounded-full text-sm font-semibold text-white bg-neutral-800 hover:bg-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            Open {channel} →
          </a>
        )}
        <ConfirmSubmitButton
          variant="primary"
          confirmVariant="primary"
          disabled={emailMissing}
          title={isEmail ? 'Send this email now?' : `Log this ${channel} message?`}
          consequence={
            isEmail ? (
              <>
                The message below goes out to{' '}
                <strong className="font-semibold">{email}</strong> from i@fitotech.lu as soon as you
                confirm. An e-mail cannot be unsent.
              </>
            ) : (
              <>
                This only records the message on the lead&apos;s timeline. Make sure you have
                actually sent it in {channel} first — nothing is sent from here.
              </>
            )
          }
          confirmLabel={isEmail ? 'Send email' : 'Log as sent'}
          cancelLabel="Not yet"
          pendingLabel={isEmail ? 'Sending…' : 'Saving…'}
        >
          {isEmail ? 'Send email →' : 'Log as sent'}
        </ConfirmSubmitButton>
        {emailMissing && (
          <span className="text-sm text-amber-800">Add an email above to send.</span>
        )}
        {!isEmail && (
          <span className="text-xs text-neutral-500 max-w-prose">
            You send it by hand in {channel}; we only log it on the timeline.
          </span>
        )}
      </div>
    </form>
  );
}
