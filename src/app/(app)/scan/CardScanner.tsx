'use client';

import { useActionState, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { Textarea } from '@/components/ui/Textarea';
import { contactRoleLabel } from '@/lib/office';
import { saveScannedContact, type ScanSaveState } from './actions';

// ─────────────────────────────────────────────────────────────────────
// One screen, one job: photograph a card, check the fields, save.
//
// It is used standing up, one-handed, in a hall, with somebody waiting. So:
// the capture control is a target you cannot miss; the photo stays on screen
// beside the fields it produced; progress says what it is doing and how long it
// has been doing it; and nothing is saved until a thumb lands on Save.
// ─────────────────────────────────────────────────────────────────────

type Fields = {
  name: string;
  company: string;
  title: string;
  email: string;
  phone: string;
  website: string;
  role: string;
  note: string;
  lang: string;
};

const EMPTY: Fields = {
  name: '',
  company: '',
  title: '',
  email: '',
  phone: '',
  website: '',
  role: 'other',
  note: '',
  lang: 'en',
};

// Who they are to us, most common first. The values are the scanner's own five
// (src/lib/card-scan.ts) and the words come from the one vocabulary module.
const ROLES = ['grower', 'distributor', 'seeds', 'parts', 'other'] as const;

const LANGS = [
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
  { value: 'nl', label: 'Dutch' },
  { value: 'cs', label: 'Czech' },
];

const EVENT_KEY = 'fitotech.scan.event';

type Photo = { url: string; stored: string | null; filename: string | null; mime: string };

type KnownPerson = { kind: 'contact' | 'lead'; id: string; name: string; company: string | null };

const personHref = (p: KnownPerson) =>
  p.kind === 'contact' ? `/contacts/${p.id}` : `/leads/${p.id}`;

type Stage = { label: string; since: number } | null;

/** Longest edge of the photo we upload, and the JPEG quality. */
const MAX_EDGE = 1600;
const QUALITY = 0.72;

/**
 * Phones take 4-megapixel photographs of a 9 cm piece of card. Shrinking in the
 * browser costs a few hundred milliseconds and saves ten seconds of upload on
 * hall wi-fi, where the file takes longer to arrive than the model takes to
 * read it.
 */
function shrink(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const k = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * k));
      canvas.height = Math.max(1, Math.round(img.height * k));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('This browser could not prepare the photo.'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('The photo could not be prepared.'))),
        'image/jpeg',
        QUALITY,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That file could not be opened as a photo.'));
    };
    img.src = url;
  });
}

export function CardScanner({
  available,
  maxBytes,
  followUpDueLabel,
  defaultNotice,
}: {
  available: boolean;
  maxBytes: number;
  followUpDueLabel: string;
  defaultNotice: string;
}) {
  const ids = useId();
  const [state, formAction] = useActionState<ScanSaveState, FormData>(saveScannedContact, null);

  // `formKey` remounts the fields, which is how a new card starts clean while
  // the fields stay uncontrolled and keep a correction through a failed save.
  const [formKey, setFormKey] = useState(0);
  const [fields, setFields] = useState<Fields | null>(available ? null : EMPTY);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [stage, setStage] = useState<Stage>(null);
  const [elapsed, setElapsed] = useState(0);
  const [readError, setReadError] = useState<string | null>(null);
  // A match found the moment the card was read, so he knows before he starts
  // correcting fields rather than after he taps Save.
  const [known, setKnown] = useState<KnownPerson | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [dismissed, setDismissed] = useState<ScanSaveState>(null);
  const [event, setEvent] = useState('');

  const photoUrlRef = useRef<string | null>(null);
  const maxMb = Math.round(maxBytes / (1024 * 1024));

  // The event is typed once per show, not once per card.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(EVENT_KEY);
      if (saved) setEvent(saved);
    } catch {
      // Private browsing, blocked storage: the field simply starts empty.
    }
  }, []);

  useEffect(() => {
    if (!stage) return;
    const timer = window.setInterval(() => setElapsed(Math.round((Date.now() - stage.since) / 1000)), 500);
    return () => window.clearInterval(timer);
  }, [stage]);

  useEffect(
    () => () => {
      if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    },
    [],
  );

  // `useActionState` has no reset, and the last result would otherwise keep the
  // success panel on screen for ever. Dismissing is by identity: the next save
  // returns a different object, so the panel comes back for it.
  const saved = state?.ok === true && state !== dismissed ? state : null;
  const failed = state && state.ok === false ? state : null;
  const reading = stage !== null;

  function rememberEvent(value: string) {
    setEvent(value);
    try {
      window.localStorage.setItem(EVENT_KEY, value.trim());
    } catch {
      // Not worth a word on screen: the field still works for this card.
    }
  }

  async function handleFile(file: File | undefined | null) {
    if (!file) return;
    setFileError(null);
    setReadError(null);
    setReplacing(false);

    if (!file.type.startsWith('image/')) {
      setFileError('That is not an image. Take a photo of the card, or pick a JPEG or PNG.');
      return;
    }
    if (file.size > maxBytes) {
      setFileError(`That image is over ${maxMb} MB. Take the photo again at a smaller size.`);
      return;
    }

    setStage({ label: 'Preparing the photo', since: Date.now() });
    setElapsed(0);

    let blob: Blob;
    try {
      blob = await shrink(file);
    } catch (e) {
      setStage(null);
      setFileError(e instanceof Error ? e.message : 'That photo could not be prepared.');
      return;
    }

    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    const url = URL.createObjectURL(blob);
    photoUrlRef.current = url;
    setPhoto({ url, stored: null, filename: file.name || null, mime: 'image/jpeg' });

    setStage({
      label: available ? 'Reading the card' : 'Storing the photo',
      since: Date.now(),
    });

    try {
      const res = await fetch('/api/card-scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'image/jpeg',
          ...(file.name ? { 'x-card-filename': encodeURIComponent(file.name) } : {}),
        },
        body: blob,
      });
      const body = (await res.json()) as {
        fields?: Fields | null;
        error?: string | null;
        duplicate?: KnownPerson | null;
        photo?: string | null;
        mime?: string;
        filename?: string | null;
      };
      if (!res.ok) throw new Error(body.error || 'The photo did not get through.');

      setPhoto({
        url,
        stored: body.photo ?? null,
        filename: body.filename ?? file.name ?? null,
        mime: body.mime ?? 'image/jpeg',
      });
      setFields(body.fields ?? EMPTY);
      setReadError(body.error ?? null);
      setKnown(body.duplicate ?? null);
      setFormKey((k) => k + 1);
    } catch (e) {
      // The photo is on screen and, if the upload reached the server, on disk.
      // The card is in his hand. So the form opens either way.
      setReadError(
        e instanceof Error ? e.message : 'The card could not be read. Type the fields in by hand.',
      );
      setFields(EMPTY);
      setKnown(null);
      setFormKey((k) => k + 1);
    } finally {
      setStage(null);
    }
  }

  function startNext() {
    setDismissed(state);
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    photoUrlRef.current = null;
    setPhoto(null);
    setFields(available ? null : EMPTY);
    setReadError(null);
    setKnown(null);
    setFileError(null);
    setReplacing(false);
    setFormKey((k) => k + 1);
    window.scrollTo({ top: 0 });
  }

  // ── The capture control ────────────────────────────────────────────
  // A label wrapping the file input: the whole tile is the target, and the
  // input stays focusable for a keyboard.
  const captureTile = (
    <label
      className="group relative flex min-h-[11rem] w-full cursor-pointer flex-col items-center
                 justify-center gap-2 rounded-2xl border-2 border-dashed border-brand-300
                 bg-brand-50/60 p-6 text-center
                 active:bg-brand-50 hover:border-brand-500
                 focus-within:outline-none focus-within:ring-2 focus-within:ring-brand-500
                 focus-within:ring-offset-2"
    >
      <input
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        disabled={reading}
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-10 w-10 text-brand-700"
      >
        <path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.8a1 1 0 0 0 .83-.45l.74-1.1A1 1 0 0 1 9.7 4h4.6a1 1 0 0 1 .83.45l.74 1.1a1 1 0 0 0 .83.45h1.8A2.5 2.5 0 0 1 21 8.5v8A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5Z" />
        <circle cx="12" cy="12.5" r="3.5" />
      </svg>
      <span className="font-display text-lg font-semibold text-brand-800">Photograph the card</span>
      <span className="text-sm text-neutral-700">
        Hold the card flat and fill the frame. JPEG, PNG or WebP, up to {maxMb} MB.
      </span>
    </label>
  );

  const filePicker = (
    <label
      className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full
                 border border-gray-200 bg-white px-5 text-[15px] font-semibold text-gray-700
                 hover:border-brand-400 hover:text-brand-700
                 focus-within:outline-none focus-within:ring-2 focus-within:ring-brand-500
                 focus-within:ring-offset-2"
    >
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={reading}
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      Choose a photo instead
    </label>
  );

  // ── Saved ──────────────────────────────────────────────────────────
  if (saved) {
    return (
      <div className="space-y-5">
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-brand-200 bg-brand-50 p-5 sm:p-6"
        >
          <h2 className="font-display text-lg font-semibold text-brand-800">
            Saved — {saved.name}
            {saved.company ? ` · ${saved.company}` : ''}
          </h2>
          <p className="mt-1 text-[15px] text-brand-900 max-w-prose">
            {saved.followUpCreated
              ? `A follow-up is on the list for ${followUpDueLabel}.`
              : 'No follow-up was created for this one.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/contacts/${saved.contactId}`}>
              <Button variant="secondary">Open the contact</Button>
            </Link>
            {saved.taskId && (
              <Link href={`/tasks/${saved.taskId}`}>
                <Button variant="secondary">Open the follow-up</Button>
              </Link>
            )}
          </div>
        </div>

        <Button size="lg" className="w-full" onClick={startNext} autoFocus>
          Scan the next card
        </Button>
      </div>
    );
  }

  // ── Reading ────────────────────────────────────────────────────────
  if (reading) {
    return (
      <div className="space-y-4">
        {photo && (
          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-black/5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.url}
              alt="The business card being read"
              className="block max-h-[22rem] w-full object-contain"
            />
          </div>
        )}
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-gray-200 bg-white p-5"
        >
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-display text-lg font-semibold text-gray-900">
              {stage?.label}…
            </span>
            <span className="shrink-0 text-sm tabular-nums text-gray-500">{elapsed}s</span>
          </div>
          <p className="mt-1 text-sm text-gray-600 max-w-prose">
            This takes a few seconds. The fields will come back for you to check.
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-gray-100">
            <div className="h-full w-1/3 rounded-full bg-brand-600 motion-safe:animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  // ── Nothing captured yet ───────────────────────────────────────────
  if (!fields) {
    return (
      <div className="space-y-4">
        {captureTile}
        <div className="flex justify-center">{filePicker}</div>
        {fileError && (
          <p role="alert" className="text-sm text-red-700 max-w-prose">
            {fileError}
          </p>
        )}
      </div>
    );
  }

  // ── The fields, for correction ─────────────────────────────────────
  return (
    <form action={formAction} className="space-y-5" key={formKey}>
      <input type="hidden" name="photo" value={photo?.stored ?? ''} />
      <input type="hidden" name="photoFilename" value={photo?.filename ?? ''} />
      <input type="hidden" name="photoMime" value={photo?.mime ?? ''} />
      <input type="hidden" name="lang" value={fields.lang} />

      {!available && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[15px] text-amber-900 max-w-prose">
          Automatic reading is unavailable on this server — no API key is set. The photo is kept;
          type the fields in off the card.
        </p>
      )}
      {readError && (
        <p
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[15px] text-amber-900 max-w-prose"
        >
          {readError}
        </p>
      )}
      {fileError && (
        <p role="alert" className="text-sm text-red-700 max-w-prose">
          {fileError}
        </p>
      )}
      {known && !failed?.duplicate && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-[15px] text-blue-900">
          <p className="max-w-prose">
            We already have that e-mail address: {known.name}
            {known.company ? ` · ${known.company}` : ''}
            {known.kind === 'lead' ? ', as a lead' : ''}.
          </p>
          <Link href={personHref(known)} className="mt-2 inline-block">
            <Button variant="secondary">Open {known.name} instead</Button>
          </Link>
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-[18rem_1fr] md:items-start">
        {/* The card stays on screen beside the fields it produced, so a letter
            can be checked against it without leaving the form. */}
        <div className="space-y-2 md:sticky md:top-4">
          {photo ? (
            <>
              <div className="overflow-hidden rounded-2xl border border-gray-200 bg-black/5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt="The photographed business card"
                  className="block max-h-[16rem] w-full object-contain md:max-h-none"
                />
              </div>
              {replacing ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <p className="text-sm text-amber-900">
                    A new photo replaces the fields below with what it reads.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <label
                      className="inline-flex min-h-11 cursor-pointer items-center rounded-full
                                 bg-brand-700 px-5 text-[15px] font-semibold text-white
                                 hover:bg-brand-800 focus-within:outline-none
                                 focus-within:ring-2 focus-within:ring-brand-500
                                 focus-within:ring-offset-2"
                    >
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="sr-only"
                        onChange={(e) => {
                          void handleFile(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                      Take a new photo
                    </label>
                    <Button variant="secondary" onClick={() => setReplacing(false)}>
                      Keep this one
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => setReplacing(true)}
                >
                  Replace the photo
                </Button>
              )}
            </>
          ) : (
            captureTile
          )}
        </div>

        <div className="space-y-4">
          <div>
            <Label htmlFor={`${ids}-name`}>Name</Label>
            <Input
              id={`${ids}-name`}
              name="name"
              defaultValue={fields.name}
              required
              maxLength={200}
              autoComplete="name"
              autoFocus
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor={`${ids}-company`}>Company</Label>
              <Input
                id={`${ids}-company`}
                name="company"
                defaultValue={fields.company}
                autoComplete="organization"
              />
            </div>
            <div>
              <Label htmlFor={`${ids}-role`}>What they do</Label>
              <Select id={`${ids}-role`} name="role" defaultValue={fields.role || 'other'}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {contactRoleLabel(r)}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor={`${ids}-email`}>E-mail</Label>
              <Input
                id={`${ids}-email`}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                defaultValue={fields.email}
              />
            </div>
            <div>
              <Label htmlFor={`${ids}-phone`}>Phone</Label>
              <Input
                id={`${ids}-phone`}
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                defaultValue={fields.phone}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor={`${ids}-title`}>Job title</Label>
              <Input id={`${ids}-title`} name="title" defaultValue={fields.title} />
            </div>
            <div>
              <Label htmlFor={`${ids}-website`}>Website</Label>
              <Input
                id={`${ids}-website`}
                name="website"
                defaultValue={fields.website}
                autoCapitalize="none"
                spellCheck={false}
                inputMode="url"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor={`${ids}-event`}>Event</Label>
              <Input
                id={`${ids}-event`}
                name="eventTag"
                value={event}
                onChange={(e) => rememberEvent(e.target.value)}
                placeholder="Horeca Expo 2026"
                aria-describedby={`${ids}-event-help`}
              />
              <p id={`${ids}-event-help`} className="mt-1.5 text-xs text-gray-500">
                Kept for the next card, and used to group the follow-ups.
              </p>
            </div>
            <div>
              <Label htmlFor={`${ids}-lang`}>Language of the card</Label>
              <Select
                id={`${ids}-lang`}
                defaultValue={fields.lang}
                onChange={(e) => setFields({ ...fields, lang: e.target.value })}
              >
                {LANGS.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor={`${ids}-note`}>What they do, in a line</Label>
            <Textarea
              id={`${ids}-note`}
              name="note"
              rows={2}
              defaultValue={fields.note}
              placeholder="What they grow, cook or sell, and what they asked for."
            />
          </div>

          {/* Consent, where the e-mail address is and not three fields below it.
              A paper card is not permission to write to anybody, and that
              sentence is saved on the contact. */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 sm:p-4">
            <Label htmlFor={`${ids}-notice`}>What they agreed to</Label>
            <Textarea
              id={`${ids}-notice`}
              name="notice"
              rows={2}
              defaultValue={defaultNotice}
              aria-describedby={`${ids}-notice-help`}
            />
            <p id={`${ids}-notice-help`} className="mt-1.5 text-xs text-amber-900 max-w-prose">
              Saved with the contact and shown wherever they appear. A card handed over at a stand
              is not consent to e-mail — change this line only if they actually said otherwise.
            </p>
          </div>

          <label className="flex min-h-11 items-start gap-3 text-[15px] text-neutral-800">
            <input
              type="checkbox"
              name="followUp"
              defaultChecked
              className="mt-0.5 h-11 w-11 shrink-0 rounded-lg border-neutral-400 text-brand-700
                         focus-visible:ring-2 focus-visible:ring-brand-500"
            />
            <span>
              Put a follow-up on the list
              <span className="block text-sm text-gray-600">
                Due {followUpDueLabel}, linked to this contact.
              </span>
            </span>
          </label>
        </div>
      </div>

      <div aria-live="assertive">
        {failed && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[15px] text-red-800"
          >
            <p className="max-w-prose">{failed.error}</p>
            {failed.duplicate && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Link href={personHref(failed.duplicate)}>
                  <Button variant="secondary">
                    Open {failed.duplicate.name}
                    {failed.duplicate.company ? ` · ${failed.duplicate.company}` : ''}
                  </Button>
                </Link>
                <SubmitButton
                  variant="secondary"
                  pendingLabel="Saving…"
                  name="allowDuplicate"
                  value="on"
                  announce={false}
                >
                  Save a second contact anyway
                </SubmitButton>
              </div>
            )}
          </div>
        )}
      </div>

      {/* The one primary action, where a thumb already is. On a phone it rides
          just above the app's own bottom tab bar (57 px tall, fixed) — sitting
          at bottom-0 would put the only way to save a card underneath it. */}
      <div className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] -mx-4 border-t border-gray-200 bg-white/95 px-4 py-3 backdrop-blur md:bottom-0 md:mx-0 md:border-0 md:bg-transparent md:px-0 md:backdrop-blur-none">
        <SubmitButton size="lg" className="w-full" pendingLabel="Saving…">
          Save contact
        </SubmitButton>
      </div>
    </form>
  );
}
