'use client';

import { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { CONTACT_ROLES, contactRoleLabel, contactSourceShort } from '@/lib/office';
import { createContact, updateContact } from './actions';

export type ContactInitial = {
  id: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  role: string | null;
  lang: string;
  owner: string | null;
  eventTag: string | null;
  source: string | null;
  notice: string | null;
  mailed: boolean;
  note: string | null;
};

const LANGS = [
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
  { value: 'nl', label: 'Dutch' },
];

const SOURCES = [
  { value: 'scan', label: 'Scanned business card' },
  { value: 'card', label: 'Form on the card page' },
  { value: 'manual', label: 'Typed in by hand' },
];

export function ContactForm({
  initial,
  roles = [],
  sources = [],
}: {
  initial?: ContactInitial;
  /** Keys in use in the database; the form adds them to what it always offered. */
  roles?: string[];
  sources?: string[];
}) {
  const roleKeys = [...new Set<string>([...CONTACT_ROLES, ...roles, ...(initial?.role ? [initial.role] : [])])];
  const sourceOptions = [...SOURCES];
  for (const k of [...sources, ...(initial?.source ? [initial.source] : [])]) {
    if (!sourceOptions.some((o) => o.value === k)) sourceOptions.push({ value: k, label: contactSourceShort(k) });
  }
  const router = useRouter();
  const action = initial ? updateContact.bind(null, initial.id) : createContact;
  const [error, formAction, pending] = useActionState(action, null);
  const cancelHref = initial ? `/contacts/${initial.id}` : '/contacts';

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          name="name"
          defaultValue={initial?.name ?? ''}
          required
          maxLength={200}
          autoFocus={!initial}
          autoComplete="name"
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="company">Company</Label>
          <Input
            id="company"
            name="company"
            defaultValue={initial?.company ?? ''}
            autoComplete="organization"
          />
        </div>
        <div>
          <Label htmlFor="role">What they do</Label>
          <Select id="role" name="role" defaultValue={initial?.role ?? ''}>
            <option value="">Not recorded</option>
            {roleKeys.map((r) => (
              <option key={r} value={r}>
                {contactRoleLabel(r)}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            defaultValue={initial?.email ?? ''}
          />
        </div>
        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            defaultValue={initial?.phone ?? ''}
          />
        </div>
      </div>

      {/* Consent sits with the e-mail address, not three fields below it: the
          two are read together or not at all. */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 sm:p-4">
        <Label htmlFor="notice">What they agreed to</Label>
        <Textarea
          id="notice"
          name="notice"
          rows={2}
          defaultValue={initial?.notice ?? ''}
          aria-describedby="notice-help"
          placeholder="paper business card, no consent to e-mail"
        />
        <p id="notice-help" className="mt-1.5 text-xs text-amber-900 max-w-prose">
          This sentence decides whether this person may be e-mailed. Write what was actually said,
          in whatever words — it is shown on their page and beside their name on every task.
        </p>
        <label className="mt-3 flex min-h-11 items-center gap-3 text-sm text-neutral-800">
          <input
            type="checkbox"
            name="mailed"
            defaultChecked={initial?.mailed ?? false}
            className="h-11 w-11 shrink-0 rounded-lg border-neutral-400 text-brand-700 focus-visible:ring-2 focus-visible:ring-brand-500"
          />
          They have already had a mail from us
        </label>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="source">How we got them</Label>
          <Select id="source" name="source" defaultValue={initial?.source ?? 'manual'}>
            {sourceOptions.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="eventTag">Event</Label>
          <Input
            id="eventTag"
            name="eventTag"
            defaultValue={initial?.eventTag ?? ''}
            autoComplete="off"
            placeholder="Horeca Expo 2026"
          />
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="lang">Language</Label>
          <Select id="lang" name="lang" defaultValue={initial?.lang ?? 'en'}>
            {LANGS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="owner">Collected by</Label>
          <Input
            id="owner"
            name="owner"
            defaultValue={initial?.owner ?? ''}
            autoComplete="off"
            placeholder="vadim"
          />
        </div>
      </div>

      <div>
        <Label htmlFor="note">Notes</Label>
        <Textarea
          id="note"
          name="note"
          rows={4}
          defaultValue={initial?.note ?? ''}
          placeholder="What they grow, cook or sell, and what they asked for."
        />
      </div>

      <div aria-live="assertive">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 max-w-prose"
          >
            {error}
          </div>
        )}
      </div>

      <div className="flex gap-2 pt-2">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={() => router.push(cancelHref)}
          disabled={pending}
        >
          Cancel
        </Button>
        <Button type="submit" size="lg" className="flex-1" disabled={pending}>
          {pending ? 'Saving…' : initial ? 'Save changes' : 'Add contact'}
        </Button>
      </div>
    </form>
  );
}
