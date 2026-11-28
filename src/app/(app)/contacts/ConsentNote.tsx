import { cn } from '@/lib/cn';
import { CONSENT_META, readConsent } from '@/lib/office';

// Whether this person may be e-mailed is the one fact about a contact that can
// get the company in trouble, so it is never a grey line under the phone
// number. Two shapes, both carrying the sentence itself:
//
//   <ConsentBadge>  — the short word, for a row in the list.
//   <ConsentNote>   — the word plus the full sentence, for the detail page.
//
// The word is derived from the sentence (src/lib/office.ts) and the sentence is
// the authority; anything the reader cannot classify says "Read the note"
// rather than guessing in either direction.

export function ConsentBadge({ notice }: { notice: string | null }) {
  const meta = CONSENT_META[readConsent(notice)];
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
        meta.badge,
      )}
    >
      {meta.label}
    </span>
  );
}

export function ConsentNote({ notice, mailed }: { notice: string | null; mailed: boolean }) {
  const reading = readConsent(notice);
  const meta = CONSENT_META[reading];

  return (
    <section
      aria-labelledby="consent-heading"
      className={cn('rounded-2xl border p-4 sm:p-5', meta.badge)}
    >
      <h2 id="consent-heading" className="font-display text-lg font-semibold">
        {meta.label}
      </h2>
      <p className="mt-1 text-sm max-w-prose">{meta.help}</p>

      {notice ? (
        <blockquote className="mt-3 border-l-2 border-black/15 pl-3 text-[15px] leading-relaxed max-w-prose">
          “{notice}”
        </blockquote>
      ) : (
        <p className="mt-3 text-[15px] max-w-prose">
          Nothing was recorded when this person was added. Treat that as no consent until somebody
          says otherwise.
        </p>
      )}

      <p className="mt-3 text-sm">
        <span className="font-semibold">
          {mailed ? 'Already mailed' : 'Not mailed yet'}
        </span>
        {mailed
          ? ' — they have had the one mail. Anything further needs a yes from them.'
          : ' — no mail has gone out from here.'}
      </p>
    </section>
  );
}
