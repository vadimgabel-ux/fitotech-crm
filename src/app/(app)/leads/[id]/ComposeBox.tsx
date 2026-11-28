'use client';

import { useState } from 'react';
import { composeMessage } from '../actions';
import { igUrl, waUrl } from '@/lib/marketing';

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

  const inputCls = 'w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500';

  return (
    <form
      action={composeMessage}
      onSubmit={(e) => {
        const msg = isEmail
          ? `Send this email now to ${email}?\n\nIt will be sent from i@fitotech.lu.`
          : `Log this ${channel} message as sent?\n\nMake sure you've actually sent it in ${channel} first.`;
        if (!confirm(msg)) e.preventDefault();
      }}
      className="space-y-2"
    >
      <input type="hidden" name="leadId" value={leadId} />
      <input type="hidden" name="channel" value={channel} />

      <div className="flex flex-wrap items-center gap-1.5">
        {CHANNELS.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setChannel(c.key)}
            className={`inline-flex items-center h-8 px-3 rounded-full text-xs font-semibold border transition-colors ${
              channel === c.key ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-neutral-600 border-neutral-200 hover:border-brand-300'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {isEmail && (
        <input name="subject" placeholder="Subject" className={inputCls} />
      )}
      <textarea
        name="body"
        required
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={5}
        placeholder={isEmail ? 'Write your email…' : `Write your ${channel} message…`}
        className={`${inputCls} leading-relaxed`}
      />

      <div className="flex flex-wrap items-center gap-2">
        {open && (
          <a href={open} target="_blank" rel="noreferrer" className="inline-flex items-center h-9 px-4 rounded-full text-sm font-semibold text-white bg-neutral-800 hover:bg-neutral-700">
            Open {channel} →
          </a>
        )}
        <button
          type="submit"
          disabled={emailMissing}
          className="inline-flex items-center h-9 px-4 rounded-full text-sm font-semibold text-white bg-gradient-to-r from-brand-600 to-emerald-500 shadow shadow-brand-500/25 hover:scale-[1.02] transition-all disabled:opacity-40 disabled:hover:scale-100"
        >
          {isEmail ? 'Send email →' : 'Log as sent'}
        </button>
        {emailMissing && <span className="text-xs text-amber-700">Add an email above to send.</span>}
        {!isEmail && <span className="text-xs text-neutral-400">Sends by hand in {channel}; we just log it on the timeline.</span>}
      </div>
    </form>
  );
}
