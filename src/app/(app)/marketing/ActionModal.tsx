'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { sendTouch, markTouchSent, skipTouch } from '../leads/actions';
import { channelMeta } from '@/lib/marketing';
import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { SubmitButton } from '@/components/ui/SubmitButton';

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

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2';
const primaryBtn =
  `inline-flex items-center justify-center min-h-11 px-5 rounded-full text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 shadow shadow-brand-700/20 motion-safe:transition-all ${FOCUS_RING}`;
const ghostBtn =
  `inline-flex items-center justify-center min-h-11 px-4 rounded-full text-sm font-semibold border border-neutral-200 text-neutral-700 hover:border-brand-400 hover:text-brand-700 ${FOCUS_RING}`;
const triggerBtn =
  `inline-flex items-center min-h-11 px-4 rounded-full text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 shadow shadow-brand-700/20 motion-safe:transition-all ${FOCUS_RING}`;

export function ActionModal({ action, triggerLabel }: { action: RowAction; triggerLabel?: string }) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const returnToRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const [copied, setCopied] = useState(false);
  const [variant, setVariant] = useState<'main' | 'alt'>('main');
  const m = channelMeta(action.bucket);
  const isEmail = action.bucket === 'email' || action.bucket === 'ambassador';
  const hasAlt = !!action.altText;
  const isAlt = hasAlt && variant === 'alt';
  const label = triggerLabel ?? (isEmail ? 'Open & send →' : 'Do it →');

  const shownBody = isAlt ? (action.altText as string) : action.body;
  const showPhoto = !isEmail && !!action.image && (!hasAlt || isAlt);

  // Escape closes, focus moves in on open and back to the trigger on close,
  // and the page behind cannot scroll while it is up. A tap on the backdrop
  // does *not* close it: it can hold a half-chosen variant. (ui-guidelines §9)
  useEffect(() => {
    if (!open) return;
    returnToRef.current = (document.activeElement as HTMLElement) ?? null;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      returnToRef.current?.focus?.();
    };
  }, [open]);

  const onPanelKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const nodes = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) ?? [],
    ).filter((n) => n.offsetParent !== null);
    if (nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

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
    `inline-flex items-center min-h-11 px-4 rounded-full text-sm font-semibold border motion-safe:transition-colors ${FOCUS_RING} ${
      active ? 'bg-brand-700 text-white border-brand-700' : 'bg-white text-neutral-700 border-neutral-200 hover:border-brand-400'
    }`;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={triggerBtn}>{label}</button>

      {open && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/40 sm:p-4">
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onKeyDown={onPanelKeyDown}
            className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[92dvh] flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center gap-2 px-5 py-4 border-b border-neutral-100">
              <span aria-hidden="true" className={`inline-flex items-center justify-center w-7 h-7 rounded text-xs font-bold border ${m.accent}`}>{m.icon}</span>
              <div className="min-w-0">
                <div id={titleId} className="font-display font-semibold text-gray-900 truncate">{action.leadName}</div>
                <div className="text-xs text-neutral-600">{m.label}{isEmail ? ' · we send it for you' : ' · you send it by hand'}</div>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className={`ml-auto inline-flex items-center justify-center min-w-11 min-h-11 rounded-full text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 ${FOCUS_RING}`}
              >
                <svg viewBox="0 0 20 20" aria-hidden="true" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {/* Variant toggle (e.g. Connection request vs InMail) */}
            {hasAlt && (
              <div className="flex gap-1.5 px-5 pt-3">
                <button type="button" onClick={() => setVariant('main')} className={pill(!isAlt)}>Connection request</button>
                <button type="button" onClick={() => setVariant('alt')} className={pill(isAlt)}>{action.altLabel ?? 'InMail — full pitch'}</button>
              </div>
            )}

            {/* What to do */}
            <div className="px-5 py-3 bg-brand-50/50 text-sm text-neutral-700 border-b border-neutral-100 mt-3">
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
                <div className="text-sm"><span className="text-neutral-600">Subject:</span> <span className="font-medium text-gray-900">{action.subject}</span></div>
              )}
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-gray-800 bg-neutral-50 border border-neutral-200 rounded-xl p-3">{shownBody}</div>
              {showPhoto && (
                <div className="pt-1">
                  <div className="text-sm font-medium text-neutral-700 mb-1">📎 Attach this photo — it sells the M60 better than words:</div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={action.image as string} alt="Fitotech M60" className="w-full max-h-44 object-cover rounded-lg border border-neutral-200" />
                  <a href={action.image as string} target="_blank" rel="noreferrer" download className="inline-block mt-1 text-xs text-brand-700 hover:underline">Open / download photo ↗</a>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="px-5 py-4 border-t border-neutral-100 flex flex-wrap items-center gap-2">
              {isEmail ? (
                action.leadEmail ? (
                  <form action={sendTouch}>
                    <input type="hidden" name="id" value={action.touchId} />
                    <ConfirmSubmitButton
                      variant="primary"
                      confirmVariant="primary"
                      title="Send this email now?"
                      consequence={
                        <>
                          The message above goes to{' '}
                          <strong className="font-semibold">{action.leadEmail}</strong> from
                          i@fitotech.lu as soon as you confirm. An e-mail cannot be unsent.
                        </>
                      }
                      confirmLabel="Send email"
                      cancelLabel="Not yet"
                      pendingLabel="Sending…"
                    >
                      Send email now →
                    </ConfirmSubmitButton>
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
                    <SubmitButton variant="secondary" pendingLabel="Saving…">
                      Mark as sent
                    </SubmitButton>
                  </form>
                </>
              )}
              <form action={skipTouch} className="ml-auto">
                <input type="hidden" name="id" value={action.touchId} />
                <ConfirmSubmitButton
                  variant="secondary"
                  confirmVariant="primary"
                  title="Skip this one?"
                  consequence={
                    <>
                      This step for{' '}
                      <strong className="font-semibold">{action.leadName}</strong> is marked as
                      skipped and nothing is sent. The rest of the sequence carries on as planned.
                    </>
                  }
                  confirmLabel="Skip it"
                  cancelLabel="Keep it"
                  pendingLabel="Skipping…"
                >
                  Skip
                </ConfirmSubmitButton>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
