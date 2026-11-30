import { Fragment } from 'react';
import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { MobilePrimaryAction } from '@/components/MobilePrimaryAction';
import { requireUser } from '@/lib/session';
import { fmtDateShortLux } from '@/lib/date';
import { letterOf, linkCls, sortByName } from '@/lib/people-list';
import { OfficeFilterBar } from './OfficeFilterBar';

export const dynamic = 'force-dynamic';

// ─────────────────────────────────────────────────────────────────────
// People · Office — us.
//
//   "Office means the company's staff, and they are the CRM's login
//    accounts — all of them have access to the CRM to some degree."
//
// So this is `User`, in the People group, in the list layout the other two
// People lists use: the person is one cell, the facts are columns, letter
// headings under the name sort, a table on the desk and a card each on a
// phone. Three people today; it is a list because the other three are.
//
// It is NOT a second user admin. Creating an account, changing a role and
// turning one off are still the /admin/users forms — one set of screens that
// know how to hash a password and refuse to lock the last admin out. The list
// that used to live at /admin/users is this page, and that URL redirects here.
//
// A manager sees the list and no controls: who their colleagues are is not
// privileged, and "all of them have access to the CRM" is exactly why the
// phone list of who to ring belongs with the rest of People.
//
// There is no inline editing here, and that is deliberate: role and active are
// permissions, not vocabulary. A dashed underline in a table is the right
// affordance for "this person is a chef" and the wrong one for "this person
// can see everybody's money".
// ─────────────────────────────────────────────────────────────────────

const SORTS = {
  name: { label: 'Name', dir: 'asc' },
  email: { label: 'E-mail', dir: 'asc' },
  role: { label: 'Role', dir: 'asc' },
  added: { label: 'Added', dir: 'desc' },
} as const;

type SortKey = keyof typeof SORTS;

const ROLE_LABEL: Record<string, string> = { ADMIN: 'Admin', MANAGER: 'Manager' };

type View = { q: string; role: string; active: string; sort: SortKey; dir: 'asc' | 'desc' };

const defaultDir = (col: SortKey) => SORTS[col].dir as 'asc' | 'desc';

function hrefFor(v: View, over: Partial<View> = {}) {
  const m = { ...v, ...over };
  const params = new URLSearchParams();
  if (m.q) params.set('q', m.q);
  if (m.role) params.set('role', m.role);
  if (m.active) params.set('active', m.active);
  params.set('sort', m.sort);
  params.set('dir', m.dir);
  return `/office?${params.toString()}`;
}

function SortLink({ col, label, view }: { col: SortKey; label: string; view: View }) {
  const active = view.sort === col;
  const nextDir = active ? (view.dir === 'asc' ? 'desc' : 'asc') : defaultDir(col);
  return (
    <Link
      href={hrefFor(view, { sort: col, dir: nextDir })}
      aria-current={active ? 'true' : undefined}
      className={`inline-flex min-h-11 items-center gap-1 rounded px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
        active ? 'text-neutral-900' : 'hover:text-neutral-900'
      }`}
    >
      {label}
      <span aria-hidden="true" className={active ? '' : 'opacity-0'}>
        {view.dir === 'asc' ? '↑' : '↓'}
      </span>
    </Link>
  );
}

function SortTh({
  col,
  label,
  view,
  className = '',
}: {
  col: SortKey;
  label: string;
  view: View;
  className?: string;
}) {
  const active = view.sort === col;
  return (
    <th
      scope="col"
      className={`px-2 py-1 font-medium ${className}`}
      aria-sort={active ? (view.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <SortLink col={col} label={label} view={view} />
    </th>
  );
}

/** Admin or Manager, in a word, with the same weight everywhere. */
function RoleTag({ role }: { role: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        role === 'ADMIN'
          ? 'bg-brand-50 text-brand-800 ring-1 ring-brand-200'
          : 'bg-neutral-100 text-neutral-700 ring-1 ring-neutral-200'
      }`}
    >
      {ROLE_LABEL[role] ?? role}
    </span>
  );
}

function ActiveTag({ active }: { active: boolean }) {
  return active ? (
    <span className="text-sm text-neutral-700">Yes</span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900 ring-1 ring-amber-200">
      Turned off
    </span>
  );
}

export default async function OfficePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; active?: string; sort?: string; dir?: string }>;
}) {
  const user = await requireUser();
  const isAdmin = user.role === 'ADMIN';

  const sp = await searchParams;
  const q = (sp.q ?? '').trim();
  const sort: SortKey = (sp.sort && sp.sort in SORTS ? sp.sort : 'name') as SortKey;
  const dir: 'asc' | 'desc' = sp.dir === 'asc' || sp.dir === 'desc' ? sp.dir : defaultDir(sort);
  const roleRaw = (sp.role ?? '').trim().toUpperCase();
  const role = roleRaw === 'ADMIN' || roleRaw === 'MANAGER' ? roleRaw : '';
  const activeRaw = (sp.active ?? '').trim();
  const activeFilter = activeRaw === 'yes' || activeRaw === 'no' ? activeRaw : '';
  const view: View = { q, role, active: activeFilter, sort, dir };
  const filtered = !!(q || role || activeFilter);

  const and: Prisma.UserWhereInput[] = [];
  if (q) {
    and.push({
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
      ],
    });
  }
  if (role) and.push({ role: role as 'ADMIN' | 'MANAGER' });
  if (activeFilter) and.push({ active: activeFilter === 'yes' });
  const where: Prisma.UserWhereInput = and.length ? { AND: and } : {};

  const orderBy: Prisma.UserOrderByWithRelationInput =
    sort === 'added' ? { createdAt: dir } : sort === 'email' ? { email: dir } : sort === 'role' ? { role: dir } : { name: dir };

  const [fetched, matching, total, adminCount, offCount] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy,
      select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
    }),
    prisma.user.count({ where }),
    prisma.user.count(),
    prisma.user.count({ where: { role: 'ADMIN', active: true } }),
    prisma.user.count({ where: { active: false } }),
  ]);

  // Same collation as the other People lists, for the same reason: the
  // database's "C" order would file "anton" after "Vadim".
  const users = sort === 'name' ? sortByName(fetched, dir) : fetched;

  const countText = `${matching} ${matching === 1 ? 'person matches' : 'people match'}`;
  const subtitle = filtered
    ? `${countText} · ${total} in all`
    : `${total} ${total === 1 ? 'account' : 'accounts'} · ${adminCount} ${
        adminCount === 1 ? 'admin' : 'admins'
      }${offCount > 0 ? ` · ${offCount} turned off` : ''}`;

  const chips: { label: string; href: string }[] = [];
  if (q) chips.push({ label: `Search: “${q}”`, href: hrefFor(view, { q: '' }) });
  if (role) chips.push({ label: `Role: ${ROLE_LABEL[role]}`, href: hrefFor(view, { role: '' }) });
  if (activeFilter)
    chips.push({
      label: activeFilter === 'yes' ? 'Active only' : 'Turned off only',
      href: hrefFor(view, { active: '' }),
    });

  let prevLetter = '';
  const rows = users.map((u) => {
    if (sort !== 'name') return { u, head: null as string | null };
    const letter = letterOf(u.name);
    const head = letter !== prevLetter ? letter : null;
    prevLetter = letter;
    return { u, head };
  });

  const manageHref = (id: string) => `/admin/users/${id}/edit`;

  return (
    <div>
      <PageHeader
        title="Office"
        subtitle={subtitle}
        actions={
          isAdmin ? (
            <Link href="/admin/users/new" className="hidden md:inline-flex">
              <Button>New account</Button>
            </Link>
          ) : undefined
        }
      />

      <OfficeFilterBar q={q} role={role} active={activeFilter} sort={sort} dir={dir} />

      <div className={filtered ? 'mb-5 flex flex-wrap items-center gap-2' : 'mb-2'} aria-live="polite">
        {filtered && (
          <>
            <p className="text-sm font-medium text-neutral-800 tabular-nums">{countText}</p>
            {chips.map((c) => (
              <Link
                key={c.label}
                href={c.href}
                aria-label={`Remove filter ${c.label}`}
                className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 text-sm font-medium text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <span className="truncate">{c.label}</span>
                <span aria-hidden="true" className="text-base leading-none">
                  ×
                </span>
              </Link>
            ))}
            <Link
              href={`/office?sort=${sort}&dir=${dir}`}
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              Clear all
            </Link>
          </>
        )}
      </div>

      {users.length === 0 ? (
        <Card className="p-8 sm:p-10 text-center">
          <p className="font-medium text-neutral-800">Nobody matches these filters</p>
          <p className="mt-1 text-sm text-neutral-500 max-w-md mx-auto">
            The search looks at the name and the e-mail address. Remove a filter above, or clear
            them all to see everybody with an account.
          </p>
          <Link href="/office" className="mt-4 inline-block">
            <Button variant="secondary" size="lg">
              Show everybody
            </Button>
          </Link>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden md:block">
            <table className="w-full table-fixed text-sm">
              <caption className="sr-only">
                The company&apos;s CRM accounts, sorted by {SORTS[sort].label.toLowerCase()},{' '}
                {dir === 'asc' ? 'ascending' : 'descending'}.
                {isAdmin
                  ? ' Open a person to change their role or turn their account off.'
                  : ' Only an admin can change an account.'}
              </caption>
              <thead className="bg-neutral-50 text-left text-neutral-600">
                <tr>
                  <SortTh col="name" label="Name" view={view} className="w-[30%]" />
                  <SortTh col="email" label="E-mail" view={view} className="w-[32%]" />
                  <SortTh col="role" label="Role" view={view} className="w-[14%]" />
                  <th scope="col" className="w-[14%] px-2 py-3 font-medium">
                    Active
                  </th>
                  <SortTh
                    col="added"
                    label="Added"
                    view={view}
                    className="hidden w-[10%] lg:table-cell"
                  />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {rows.map(({ u, head }) => (
                  <Fragment key={u.id}>
                    {head && (
                      <tr className="bg-neutral-50">
                        <th
                          scope="rowgroup"
                          colSpan={5}
                          className="px-4 py-1.5 text-left text-sm font-semibold text-neutral-700"
                        >
                          {head}
                        </th>
                      </tr>
                    )}
                    <tr className="align-middle hover:bg-neutral-50 focus-within:bg-neutral-50">
                      <td className="px-2 py-2">
                        {isAdmin ? (
                          <Link
                            href={manageHref(u.id)}
                            className="block min-h-11 min-w-0 rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                          >
                            <span className="block truncate text-base font-semibold text-neutral-900">
                              {u.name}
                            </span>
                            <span className="block text-sm text-neutral-600">Manage account</span>
                          </Link>
                        ) : (
                          <span className="flex min-h-11 items-center truncate px-1 text-base font-semibold text-neutral-900">
                            {u.name}
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-2">
                        <a href={`mailto:${u.email}`} className={linkCls} title={u.email}>
                          <span className="truncate">{u.email}</span>
                        </a>
                      </td>
                      <td className="px-2 py-2">
                        <RoleTag role={u.role} />
                      </td>
                      <td className="px-2 py-2">
                        <ActiveTag active={u.active} />
                      </td>
                      <td className="hidden px-2 py-2 text-xs text-neutral-500 tabular-nums whitespace-nowrap lg:table-cell">
                        {fmtDateShortLux(u.createdAt)}
                      </td>
                    </tr>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phone: one card each, nothing to scroll sideways for. */}
          <div className="md:hidden flex flex-wrap items-center gap-2 border-b border-neutral-100 px-4 py-2">
            <span className="text-xs text-neutral-600">Sort</span>
            {(Object.keys(SORTS) as SortKey[]).map((key) => {
              const active = sort === key;
              const nextDir = active ? (dir === 'asc' ? 'desc' : 'asc') : defaultDir(key);
              return (
                <Link
                  key={key}
                  href={hrefFor(view, { sort: key, dir: nextDir })}
                  aria-current={active ? 'true' : undefined}
                  className={`inline-flex min-h-11 items-center rounded-full border px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                    active
                      ? 'border-brand-700 bg-brand-700 text-white'
                      : 'border-neutral-200 bg-white text-neutral-700'
                  }`}
                >
                  {SORTS[key].label}
                  {active ? (dir === 'asc' ? ' ↑' : ' ↓') : ''}
                </Link>
              );
            })}
          </div>

          <ul className="md:hidden divide-y divide-neutral-100">
            {rows.map(({ u, head }) => (
              <Fragment key={u.id}>
                {head && (
                  <li className="bg-neutral-50 px-4 py-1.5">
                    <h2 className="text-sm font-semibold text-neutral-700">{head}</h2>
                  </li>
                )}
                <li className="pb-2">
                  <div className="flex min-h-11 items-baseline justify-between gap-3 px-4 pb-1 pt-3">
                    <span className="min-w-0 break-words text-lg font-semibold leading-snug text-neutral-900">
                      {u.name}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-neutral-500">
                      {fmtDateShortLux(u.createdAt)}
                    </span>
                  </div>
                  <div className="px-4">
                    <a href={`mailto:${u.email}`} className={`${linkCls} break-all`}>
                      {u.email}
                    </a>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 px-4 pt-1">
                    <RoleTag role={u.role} />
                    <ActiveTag active={u.active} />
                    {isAdmin && (
                      <Link
                        href={manageHref(u.id)}
                        className="ml-auto inline-flex min-h-11 items-center rounded-full border border-neutral-200 px-4 text-sm font-semibold text-brand-700 active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        Manage
                      </Link>
                    )}
                  </div>
                </li>
              </Fragment>
            ))}
          </ul>
        </Card>
      )}

      <p className="mt-4 max-w-prose text-sm text-neutral-600">
        {isAdmin ? (
          <>
            Everybody here can sign in. An admin sees Settings and the money; a manager does not.
            Accounts are created and changed on their own screens —{' '}
            <Link
              href="/admin/users/new"
              className="rounded text-brand-700 underline decoration-brand-300 underline-offset-4 hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              add somebody
            </Link>
            .
          </>
        ) : (
          'Everybody here can sign in. Only an admin can add an account, change a role or turn one off.'
        )}
      </p>

      {isAdmin && <MobilePrimaryAction href="/admin/users/new" label="New account" />}
    </div>
  );
}
