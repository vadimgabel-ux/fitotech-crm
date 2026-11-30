'use client';

import { useRouter } from 'next/navigation';
import { useTransition, type FormEvent } from 'react';

// The search box and the three filters. It is a plain GET form first (so it
// works before JavaScript and with the keyboard), and with JavaScript it
// applies a filter the moment it is chosen and drops the empty parameters, so
// the address stays short enough to send to somebody.

type Option = { value: string; label: string };

const selectCls =
  'h-11 w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-3 pr-8 text-[15px] focus:outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500';

export function FilterBar({
  base,
  q,
  role,
  source,
  contacted,
  showContacted,
  sort,
  dir,
  roleLabel,
  searchLabel,
  roleOptions,
  sourceOptions,
}: {
  /** The list this bar belongs to — /contacts or /suppliers. */
  base: string;
  q: string;
  role: string;
  source: string;
  contacted: string;
  /** Only the sales lists ask "have we got back to them". */
  showContacted: boolean;
  sort: string;
  dir: string;
  roleLabel: string;
  searchLabel: string;
  roleOptions: Option[];
  sourceOptions: Option[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function go(form: HTMLFormElement) {
    const fd = new FormData(form);
    const params = new URLSearchParams();
    for (const [k, v] of fd.entries()) {
      const s = String(v).trim();
      if (s) params.set(k, s);
    }
    const qs = params.toString();
    startTransition(() => router.push(qs ? `${base}?${qs}` : base));
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    go(e.currentTarget);
  }

  const apply = (e: React.ChangeEvent<HTMLSelectElement>) => e.currentTarget.form && go(e.currentTarget.form);

  return (
    <form action={base} method="get" role="search" onSubmit={onSubmit} className="mb-3 space-y-2">
      <input type="hidden" name="sort" value={sort} />
      <input type="hidden" name="dir" value={dir} />
      <div className="flex gap-2">
        <label htmlFor="contact-q" className="sr-only">
          {searchLabel}
        </label>
        <input
          id="contact-q"
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Name, company or e-mail"
          autoCapitalize="none"
          spellCheck={false}
          className="h-11 min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 text-[15px] placeholder:text-neutral-500 focus:outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500"
        />
        <button
          type="submit"
          className="h-11 shrink-0 rounded-lg border border-neutral-300 bg-white px-5 text-[15px] font-medium text-neutral-700 hover:border-brand-400 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          {pending ? 'Searching…' : 'Search'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className="min-w-0">
          <label htmlFor="f-role" className="sr-only">
            Filter by {roleLabel.toLowerCase()}
          </label>
          <select id="f-role" name="role" defaultValue={role} onChange={apply} className={selectCls}>
            <option value="">All {roleLabel.toLowerCase() === 'supplies' ? 'supplies' : 'roles'}</option>
            {roleOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <label htmlFor="f-source" className="sr-only">
            Filter by where they came from
          </label>
          <select id="f-source" name="source" defaultValue={source} onChange={apply} className={selectCls}>
            <option value="">All sources</option>
            {sourceOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        {/* Who is still waiting for an answer — the question Today asks on the
            home screen, so the list can answer it in one tap. */}
        {showContacted && (
          <div className="min-w-0">
            <label htmlFor="f-contacted" className="sr-only">
              Filter by whether we have contacted them
            </label>
            <select
              id="f-contacted"
              name="contacted"
              defaultValue={contacted}
              onChange={apply}
              className={selectCls}
            >
              <option value="">Contacted or not</option>
              <option value="no">Not contacted yet</option>
              <option value="yes">Contacted</option>
            </select>
          </div>
        )}
      </div>
      <noscript>
        <button type="submit" className="h-11 rounded-lg border border-neutral-300 bg-white px-5 text-[15px]">
          Apply filters
        </button>
      </noscript>
    </form>
  );
}
