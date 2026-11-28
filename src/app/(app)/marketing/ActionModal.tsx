'use client';

import { useState } from 'react';
import { sendTouch, markTouchSent, skipTouch } from '../leads/actions';
import { channelMeta } from '@/lib/marketing';

// One concrete thing to do: a prepared message + the right action for its channel.
export type RowAction = {
  touchId: string;
  bucket: string;          // email | ambassador | linkedin | instagram | whatsapp
  leadName: string;
  leadEmail: string | null;
  subject: string | null;
  body: string;
  openUrl: string | null;  // LinkedIn / Instagram / WhatsApp link (null for email)
  image?: string | null;   // recommended photo to attach (DM / InMail only)
  altText?: string | null; // alternative message (e.g. an InMail full pitch)
  altLabel?: string | null;
};

const primaryBtn =
  'inline-flex items-center justify-center h-10 px-5 rounded-full text-sm font-semibold text-white bg-gradient-to-r from-brand-600 to-emerald-500 shadow shadow-brand-500/25 hover:scale-[1.02] transition-all';
const ghostBtn =
  'inline-flex items-center justify-center h-10 px-4 rounded-full text-sm font-semibold border border-neutral-200 text-neutral-700 hover:border-brand-400 hover:text-brand-700';
const triggerBtn =
  'inline-flex items-center h-8 px-3 rounded-full text-xs font-semibold text-white bg-gradient-to-r from-brand-600 to-emerald-500 shadow shadow-brand-500/25 hover:scale-[1.02] transition-all';

export function ActionModal({ action, triggerLabel }: { action: RowAction; triggerLabel?: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [variant, setVariant] = useState<'main' | 'alt'>('main');
  const m = channelMeta(action.bucket);
  const isEmail = action.bucket === 'email' || action.bucket === 'ambassador';
  const hasAlt = !!action.altText;
  const isAlt = hasAlt && variant === 'alt';
  const label = triggerLabel ?? (isEmail ? 'Open & send →' : 'Do it →');

  const shownBody = isAlt ? (action.altText as string) : action.body;
  const showPhoto = !isEmail && !!action.image && (!hasAlt || isAlt);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shownBody);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked — user can select the text manually */
    }
  };

  const pill = (active: boolean) =>
    `inline-flex items-center h-7 px-3 rounded-full text-xs font-semibold border transition-colors ${
      active ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-neutral-600 border-neutral-200 hover:border-brand-300'
    }`;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={triggerBtn}>{label}</button>

      {open && (
        <div
          className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/40 sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[92dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center gap-2 px-5 py-4 border-b border-neutral-100">
              <span className={`inline-flex items-center justify-center w-7 h-7 rounded text-xs font-bold border ${m.accent}`}>{m.icon}</span>
              <div className="min-w-0">
                <div className="font-display font-semibold text-gray-900 truncate">{action.leadName}</div>
                <div className="text-[11px] text-neutral-500">{m.label}{isEmail ? ' · we send it for you' : ' · you send it by hand'}</div>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="ml-auto text-neutral-400 hover:text-neutral-700 text-2xl leading-none px-2">×</button>
            </div>

            {/* Variant toggle (e.g. Connection request vs InMail) */}
            {hasAlt && (
              <div className="flex gap-1.5 px-5 pt-3">
                <button type="button" onClick={() => setVariant('main')} className={pill(!isAlt)}>Connection request</button>
                <button type="button" onClick={() => setVariant('alt')} className={pill(isAlt)}>{action.altLabel ?? 'InMail — full pitch'}</button>
              </div>
            )}

            {/* What to do */}
            <div className="px-5 py-3 bg-brand-50/50 text-[13px] text-neutral-700 border-b border-neutral-100 mt-3">
              {isEmail ? (
                <>Read the message below, then press <b>“Send email now”</b>. It goes out automatically from i@fitotech.lu.</>
              ) : hasAlt ? (
                isAlt ? (
                  <><b>InMail (Sales Navigator):</b> <b>1.</b> Copy. <b>2.</b> Open the profile. <b>3.</b> <b>Message</b> → paste, attach the photo, send. <b>4.</b> Mark as sent. <span className="text-neutral-500">Uses an InMail credit — best for priority leads.</span></>
                ) : (
                  <><b>1.</b> Copy. <b>2.</b> Open the profile. <b>3.</b> <b>Connect</b> → “Add a note” → paste → send. <b>4.</b> Mark as sent.</>
                )
              ) : action.image ? (
                <><b>1.</b> Press <b>Copy</b>. &nbsp;<b>2.</b> Press <b>Open {m.label}</b>. &nbsp;<b>3.</b> Paste the text, <b>attach the photo below</b>, send. &nbsp;<b>4.</b> Come back and press <b>“Mark as sent”</b>.</>
              ) : (
                <><b>1.</b> Press <b>Copy</b>. &nbsp;<b>2.</b> Press <b>Open {m.label}</b>. &nbsp;<b>3.</b> Paste &amp; send it there. &nbsp;<b>4.</b> Come back and press <b>“Mark as sent”</b>.</>
              )}
            </div>

            {/* Message */}
            <div className="px-5 py-4 space-y-2 overflow-y-auto">
              {isEmail && action.subject && (
                <div className="text-sm"><span className="text-neutral-400">Subject:</span> <span className="font-medium text-gray-900">{action.subject}</span></div>
              )}
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-gray-800 bg-neutral-50 border border-neutral-200 rounded-xl p-3">{shownBody}</div>
              {showPhoto && (
                <div className="pt-1">
                  <div className="text-[12px] font-medium text-neutral-700 mb-1">📎 Attach this photo — it sells the M60 better than words:</div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={action.image as string} alt="Fitotech M60" className="w-full max-h-44 object-cover rounded-lg border border-neutral-200" />
                  <a href={action.image as string} target="_blank" rel="noreferrer" download className="inline-block mt-1 text-[11px] text-brand-700 hover:underline">Open / download photo ↗</a>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="px-5 py-4 border-t border-neutral-100 flex flex-wrap items-center gap-2">
              {isEmail ? (
                action.leadEmail ? (
                  <form
                    action={sendTouch}
                    onSubmit={(e) => { if (!confirm(`Send to ${action.leadEmail}?\n\nIt will be sent from i@fitotech.lu.`)) e.preventDefault(); }}
                  >
                    <input type="hidden" name="id" value={action.touchId} />
                    <button type="submit" className={primaryBtn}>Send email now →</button>
                  </form>
                ) : (
                  <span className="text-sm text-amber-700">This lead has no email yet — add one on the lead page first.</span>
                )
              ) : (
                <>
                  <button type="button" onClick={copy} className={primaryBtn}>{copied ? 'Copied ✓' : 'Copy message'}</button>
                  {action.openUrl && (
                    <a href={action.openUrl} target="_blank" rel="noreferrer" className={ghostBtn}>
                      {action.openUrl.includes('/search/') ? `Find on ${m.label} 🔍` : `Open ${m.label} ↗`}
                    </a>
                  )}
                  <form action={markTouchSent}>
                    <input type="hidden" name="id" value={action.touchId} />
                    <button type="submit" className={ghostBtn}>Mark as sent</button>
                  </form>
                </>
              )}
              <form action={skipTouch} onSubmit={(e) => { if (!confirm('Skip this one for now?')) e.preventDefault(); }} className="ml-auto">
                <input type="hidden" name="id" value={action.touchId} />
                <button type="submit" className="text-xs text-neutral-400 hover:text-neutral-600">skip</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
