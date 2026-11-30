'use client';

import { useRouter } from 'next/navigation';
import { useTransition, type FormEvent } from 'react';

// The Office list's search and two filters. Same bar as the other People
// lists (src/app/(app)/contacts/FilterBar.tsx): a plain GET form first, so it
// works with the keyboard and before JavaScript, and with JavaScript it
// applies a choice the moment it is made and drops the empty parameters.
//
// It is a separate component rather than a prop on the other one because it
// filters different columns — role is ADMIN | MANAGER here, not a free
// vocabulary — and a bar that took either shape would be a bar that takes any
// shape.

const selectCls =
  'h-11 w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-3 pr-8 text-[15px] focus:outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500';

export function OfficeFilterBar({
  q,
  role,
  active,
  sort,
  dir,
}: {
  q: string;
  role: string;
  active: string;
  sort: string;
  dir: string;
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
    startTransition(() => router.push(qs ? `/office?${qs}` : '/office'));
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    go(e.currentTarget);
  }

  const apply = (e: React.ChangeEvent<HTMLSelectElement>) =>
    e.currentTarget.form && go(e.currentTarget.form);

  return (
    <form action="/office" method="get" role="search" onSubmit={onSubmit} className="mb-3 space-y-2">
      <input type="hidden" name="sort" value={sort} />
      <input type="hidden" name="dir" value={dir} />
      <div className="flex gap-2">
        <label htmlFor="office-q" className="sr-only">
          Search the office by name or e-mail
        </label>
        <input
          id="office-q"
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Name or e-mail"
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
          <label htmlFor="of-role" className="sr-only">
            Filter by role
          </label>
          <select id="of-role" name="role" defaultValue={role} onChange={apply} className={selectCls}>
            <option value="">All roles</option>
            <option value="ADMIN">Admin</option>
            <option value="MANAGER">Manager</option>
          </select>
        </div>
        <div className="min-w-0">
          <label htmlFor="of-active" className="sr-only">
            Filter by whether the account can sign in
          </label>
          <select
            id="of-active"
            name="active"
            defaultValue={active}
            onChange={apply}
            className={selectCls}
          >
            <option value="">Active or not</option>
            <option value="yes">Active</option>
            <option value="no">Turned off</option>
          </select>
        </div>
      </div>
      <noscript>
        <button
          type="submit"
          className="h-11 rounded-lg border border-neutral-300 bg-white px-5 text-[15px]"
        >
          Apply filters
        </button>
      </noscript>
    </form>
  );
}
