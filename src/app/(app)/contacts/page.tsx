import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { MobilePrimaryAction } from '@/components/MobilePrimaryAction';
import { fmtDateShortLux } from '@/lib/date';
import { contactRoleLabel, contactSourceShort } from '@/lib/office';
import { ConsentBadge } from './ConsentNote';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 100;

// Sorting is plain links, not a client component: the server already fetches
// the page and a sorted view should survive a reload and a shared URL.
const SORTS = {
  added: { label: 'Added', orderBy: { createdAt: 'desc' } },
  name: { label: 'Name', orderBy: { name: 'asc' } },
  company: { label: 'Company', orderBy: { company: 'asc' } },
  role: { label: 'Role', orderBy: { role: 'asc' } },
} as const;

type SortKey = keyof typeof SORTS;

function orderFor(sort: SortKey, dir: 'asc' | 'desc'): Prisma.ContactOrderByWithRelationInput[] {
  const field = Object.keys(SORTS[sort].orderBy)[0] as 'createdAt' | 'name' | 'company' | 'role';
  // Nulls last on company, otherwise the blanks sit at the top of the list and
  // the first screenful says nothing.
  const primary =
    field === 'company'
      ? ({ company: { sort: dir, nulls: 'last' } } as Prisma.ContactOrderByWithRelationInput)
      : ({ [field]: dir } as Prisma.ContactOrderByWithRelationInput);
  // A stable tie-break, so two people with the same role never swap places
  // between loads.
  return field === 'name' ? [primary] : [primary, { name: 'asc' }];
}


/** A header that sorts. The arrow shows the direction actually in force. */
function SortTh({
  col,
  label,
  align,
  q,
  sort,
  dir,
}: {
  col: SortKey;
  label: string;
  align?: 'right';
  q: string;
  sort: SortKey;
  dir: 'asc' | 'desc';
}) {
  const active = sort === col;
  const nextDir = active ? (dir === 'asc' ? 'desc' : 'asc') : Object.values(SORTS[col].orderBy)[0];
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  params.set('sort', col);
  params.set('dir', String(nextDir));
  return (
    <th
      scope="col"
      className={`px-4 py-2 font-medium ${align === 'right' ? 'text-right' : ''}`}
      aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <Link
        href={`/contacts?${params.toString()}`}
        className={`inline-flex min-h-11 items-center gap-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
          active ? 'text-neutral-900' : 'hover:text-neutral-900'
        }`}
      >
        {label}
        <span aria-hidden="true" className={active ? '' : 'opacity-0'}>
          {dir === 'asc' ? '\u2191' : '\u2193'}
        </span>
      </Link>
    </th>
  );
}

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string; dir?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? '').trim();
  const sort: SortKey = (sp.sort && sp.sort in SORTS ? sp.sort : 'added') as SortKey;
  const dir: 'asc' | 'desc' =
    sp.dir === 'asc' || sp.dir === 'desc'
      ? sp.dir
      : (Object.values(SORTS[sort].orderBy)[0] as 'asc' | 'desc');

  // Name, company, e-mail — the three things somebody has in hand when they
  // are trying to find a person again a week after an expo.
  const where: Prisma.ContactWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { company: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
        ],
      }
    : {};

  const [contacts, matching, total] = await Promise.all([
    prisma.contact.findMany({
      where,
      orderBy: orderFor(sort, dir),
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        company: true,
        email: true,
        phone: true,
        role: true,
        source: true,
        notice: true,
        createdAt: true,
        _count: { select: { tasks: true } },
      },
    }),
    prisma.contact.count({ where }),
    prisma.contact.count(),
  ]);

  const subtitle = q
    ? `${matching} match${matching === 1 ? '' : 'es'} for “${q}” · ${total} in all`
    : matching > contacts.length
      ? `${contacts.length} shown · ${total} in all`
      : `${total} ${total === 1 ? 'person' : 'people'}`;

  return (
    <div>
      <PageHeader
        title="Contacts"
        subtitle={subtitle}
        actions={
          <Link href="/contacts/new" className="hidden md:inline-flex">
            <Button>New contact</Button>
          </Link>
        }
      />

      {/* A plain GET form, so search works before JS and from the keyboard. */}
      <form className="mb-5 flex gap-2" role="search">
        <label htmlFor="contact-q" className="sr-only">
          Search contacts by name, company or e-mail
        </label>
        <input
          id="contact-q"
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search name, company or e-mail"
          autoCapitalize="none"
          spellCheck={false}
          className="flex-1 min-w-0 h-11 px-3 rounded-lg border border-neutral-300 bg-white text-[15px] placeholder:text-neutral-500 focus:outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500"
        />
        <button
          type="submit"
          className="h-11 shrink-0 px-5 rounded-lg border border-neutral-300 bg-white text-[15px] font-medium text-neutral-700 hover:border-brand-400 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          Search
        </button>
      </form>

      {contacts.length === 0 ? (
        <Card className="p-8 sm:p-10 text-center">
          {q ? (
            <>
              <p className="font-medium text-neutral-800">Nobody matches “{q}”</p>
              <p className="mt-1 text-sm text-neutral-500 max-w-md mx-auto">
                The search looks at the name, the company and the e-mail address. Try part of one of
                those.
              </p>
              <Link href="/contacts" className="mt-4 inline-block">
                <Button variant="secondary" size="lg">
                  Show all contacts
                </Button>
              </Link>
            </>
          ) : (
            <>
              <p className="font-medium text-neutral-800">No contacts yet</p>
              <p className="mt-1 text-sm text-neutral-500 max-w-md mx-auto">
                People you meet at a stand, or who fill in the form on the card page, land here with
                what they agreed to.
              </p>
              <Link href="/contacts/new" className="mt-4 inline-block">
                <Button size="lg">Add the first contact</Button>
              </Link>
            </>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {/* Desktop: a table. */}
          <div className="hidden md:block">
            <table className="w-full text-sm">
              <caption className="sr-only">
                Contacts, sorted by {SORTS[sort].label.toLowerCase()}, {dir === 'asc' ? 'ascending' : 'descending'}
              </caption>
              <thead className="bg-neutral-50 text-left text-neutral-600">
                <tr>
                  <SortTh col="name" label="Name" q={q} sort={sort} dir={dir} />
                  <SortTh col="role" label="Role" q={q} sort={sort} dir={dir} />
                  <SortTh col="company" label="Company" q={q} sort={sort} dir={dir} />
                  <th scope="col" className="px-4 py-2 font-medium">
                    Contact
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Mailing
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    From
                  </th>
                  <SortTh col="added" label="Added" align="right" q={q} sort={sort} dir={dir} />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {contacts.map((c) => (
                  <tr key={c.id} className="hover:bg-neutral-50 focus-within:bg-neutral-50">
                    <td className="px-4 py-2.5">
                      <Link
                        href={`/contacts/${c.id}`}
                        className="block rounded font-medium text-neutral-900 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        {c.name}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700">
                        {contactRoleLabel(c.role)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-neutral-700">{c.company || '—'}</td>
                    <td className="px-4 py-2.5 text-neutral-700">
                      <span className="block break-all">{c.email ?? '—'}</span>
                      {c.phone && (
                        <span className="block text-xs text-neutral-500 tabular-nums">
                          {c.phone}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <ConsentBadge notice={c.notice} />
                    </td>
                    <td className="px-4 py-2.5 text-neutral-600">
                      {contactSourceShort(c.source)}
                      {c._count.tasks > 0 && (
                        <span className="block text-xs text-neutral-500 tabular-nums">
                          {c._count.tasks} task{c._count.tasks === 1 ? '' : 's'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right text-neutral-500 tabular-nums whitespace-nowrap">
                      {fmtDateShortLux(c.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phone: one card per person. Nothing to scroll sideways for (§5). */}
          <div className="md:hidden flex flex-wrap items-center gap-2 border-b border-neutral-100 px-4 py-2">
            <span className="text-xs text-neutral-500">Sort</span>
            {(Object.keys(SORTS) as SortKey[]).map((key) => {
              const active = sort === key;
              const nextDir = active
                ? dir === 'asc'
                  ? 'desc'
                  : 'asc'
                : Object.values(SORTS[key].orderBy)[0];
              const params = new URLSearchParams();
              if (q) params.set('q', q);
              params.set('sort', key);
              params.set('dir', String(nextDir));
              return (
                <Link
                  key={key}
                  href={`/contacts?${params.toString()}`}
                  aria-current={active ? 'true' : undefined}
                  className={`inline-flex min-h-11 items-center rounded-full border px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                    active
                      ? 'border-brand-700 bg-brand-700 text-white'
                      : 'border-neutral-200 bg-white text-neutral-700'
                  }`}
                >
                  {SORTS[key].label}
                  {active ? (dir === 'asc' ? ' \u2191' : ' \u2193') : ''}
                </Link>
              );
            })}
          </div>

          <ul className="md:hidden divide-y divide-neutral-100">
            {contacts.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/contacts/${c.id}`}
                  className="block p-4 min-h-11 active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 font-medium text-neutral-900 break-words">
                      {c.name}
                    </span>
                    <ConsentBadge notice={c.notice} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700">
                      {contactRoleLabel(c.role)}
                    </span>
                    <span className="min-w-0 text-xs text-neutral-500 break-words">
                      {[c.company, contactSourceShort(c.source)].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {matching > contacts.length && (
            <p className="border-t border-neutral-100 px-4 py-3 text-xs text-neutral-500">
              The {contacts.length} most recently added are shown, of {matching}. Search by name,
              company or e-mail to reach the rest.
            </p>
          )}
        </Card>
      )}

      <MobilePrimaryAction href="/contacts/new" label="New contact" />
    </div>
  );
}
