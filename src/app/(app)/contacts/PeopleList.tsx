import { Fragment } from 'react';
import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { MobilePrimaryAction } from '@/components/MobilePrimaryAction';
import { fmtDateShortLux } from '@/lib/date';
import {
  CONTACT_ROLES,
  CONTACT_SOURCES,
  contactRoleLabel,
  contactSourceShort,
} from '@/lib/office';
import { VOCAB_NONE, normaliseVocab } from '@/lib/contact-fields';
import { SUPPLIER_ROLES, type ContactKind } from '@/lib/lead-merge';
import { letterOf, linkCls, sortByName, telHref } from '@/lib/people-list';
import { FilterBar } from './FilterBar';
import { InlineField } from './InlineField';
import { ContactedBox } from './ContactedBox';
import { MakeClientButton } from './MakeClientButton';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 100;

// ─────────────────────────────────────────────────────────────────────
// One list of people, three times over.
//
// It was the Contacts list: the layout the owner settled on after the expo —
// the person as one cell, role and source edited in place, letter headings
// under the name sort, a table on the desk and a card per person on a phone.
// Leads had a second list of their own, with the same people in it under a
// different shape, because a lead was once a slot in a cold-mail sequence.
//
// "Leads and contacts are the same thing." So this component is that list,
// with `kind` saying which people it is showing — and the layout is not
// re-decided per list:
//
//   kind=lead      → People · Leads      (/contacts)
//   kind=supplier  → People · Suppliers  (/suppliers)
//
// Office (the login accounts) is the third list and sits in /office: it reads
// `User`, not `Contact`, so it cannot share the query — it shares the chrome
// through src/lib/people-list.ts and the same row shape by hand.
// ─────────────────────────────────────────────────────────────────────

const SORTS = {
  added: { label: 'Added', orderBy: { createdAt: 'desc' } },
  name: { label: 'Name', orderBy: { name: 'asc' } },
  company: { label: 'Company', orderBy: { company: 'asc' } },
  role: { label: 'Role', orderBy: { role: 'asc' } },
  source: { label: 'From', orderBy: { source: 'asc' } },
} as const;

type SortKey = keyof typeof SORTS;

function orderFor(sort: SortKey, dir: 'asc' | 'desc'): Prisma.ContactOrderByWithRelationInput[] {
  const field = Object.keys(SORTS[sort].orderBy)[0] as
    | 'createdAt'
    | 'name'
    | 'company'
    | 'role'
    | 'source';
  // Nulls last wherever the field can be blank, otherwise the empties sit at
  // the top and the first screenful says nothing.
  const primary =
    field === 'company' || field === 'role' || field === 'source'
      ? ({ [field]: { sort: dir, nulls: 'last' } } as Prisma.ContactOrderByWithRelationInput)
      : ({ [field]: dir } as Prisma.ContactOrderByWithRelationInput);
  // A stable tie-break, so two people with the same role never swap places
  // between loads.
  return field === 'name' ? [primary] : [primary, { name: 'asc' }];
}

/** "Have we got back to them?" as a filter value. */
type Contacted = '' | 'yes' | 'no';

type View = {
  q: string;
  role: string;
  source: string;
  contacted: Contacted;
  sort: SortKey;
  dir: 'asc' | 'desc';
};

type KindConfig = {
  title: string;
  base: string;
  newHref: string;
  newLabel: string;
  /** Does this list ask "have we contacted them" and offer "Make a client"? */
  sales: boolean;
  roleHeading: string;
  roleEditLabel: string;
  roleOffered: readonly string[];
  searchLabel: string;
  emptyTitle: string;
  emptyBody: string;
  firstLabel: string;
};

const KINDS: Record<ContactKind, KindConfig> = {
  lead: {
    title: 'Leads',
    base: '/contacts',
    newHref: '/contacts/new',
    newLabel: 'New lead',
    sales: true,
    roleHeading: 'Role',
    roleEditLabel: 'New role',
    roleOffered: CONTACT_ROLES,
    searchLabel: 'Search leads by name, company or e-mail',
    emptyTitle: 'No leads yet',
    emptyBody:
      'A lead is anybody we are working towards a sale: somebody who asked about the M60 on the site, or whose card you photographed at a stand. Both land here.',
    firstLabel: 'Add the first lead',
  },
  supplier: {
    title: 'Suppliers',
    base: '/suppliers',
    newHref: '/contacts/new?kind=supplier',
    newLabel: 'New supplier',
    sales: false,
    // A supplier's role is what they supply — seeds, parts. Same column, same
    // editing, different question, which is why `kind` and `role` are two
    // fields and not one.
    roleHeading: 'Supplies',
    roleEditLabel: 'New kind of supply',
    roleOffered: SUPPLIER_ROLES,
    searchLabel: 'Search suppliers by name, company or e-mail',
    emptyTitle: 'No suppliers yet',
    emptyBody:
      'Somebody we buy from — seeds, substrate, parts for the modules. Add one here, or open anybody in Leads and move them to Suppliers.',
    firstLabel: 'Add the first supplier',
  },
};

/** The address for a view, with only the parameters that are set. */
function hrefFor(base: string, v: View, over: Partial<View> = {}) {
  const m = { ...v, ...over };
  const params = new URLSearchParams();
  if (m.q) params.set('q', m.q);
  if (m.role) params.set('role', m.role);
  if (m.source) params.set('source', m.source);
  if (m.contacted) params.set('contacted', m.contacted);
  params.set('sort', m.sort);
  params.set('dir', m.dir);
  return `${base}?${params.toString()}`;
}

const defaultDir = (col: SortKey) => Object.values(SORTS[col].orderBy)[0] as 'asc' | 'desc';

/** The link that sorts by a column. The arrow shows the direction actually in force. */
function SortLink({
  col,
  label,
  view,
  base,
}: {
  col: SortKey;
  label: string;
  view: View;
  base: string;
}) {
  const active = view.sort === col;
  const nextDir = active ? (view.dir === 'asc' ? 'desc' : 'asc') : defaultDir(col);
  return (
    <Link
      href={hrefFor(base, view, { sort: col, dir: nextDir })}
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

/** A header that sorts by one column. */
function SortTh({
  col,
  label,
  view,
  base,
  className = '',
}: {
  col: SortKey;
  label: string;
  view: View;
  base: string;
  className?: string;
}) {
  const active = view.sort === col;
  return (
    <th
      scope="col"
      className={`px-2 py-1 font-medium ${className}`}
      aria-sort={active ? (view.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <SortLink col={col} label={label} view={view} base={base} />
    </th>
  );
}

function Th({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <th scope="col" className={`px-2 py-3 font-medium ${className}`}>
      {children}
    </th>
  );
}

/** Role and source as filter/edit choices, the database's values first. */
async function vocabulary(kind: ContactKind, offered: readonly string[]) {
  const where: Prisma.ContactWhereInput = { kind };
  const [roles, sources] = await Promise.all([
    prisma.contact.groupBy({ by: ['role'], where, _count: { _all: true } }),
    prisma.contact.groupBy({ by: ['source'], where, _count: { _all: true } }),
  ]);
  const inDb = (rows: { role?: string | null; source?: string | null }[], k: 'role' | 'source') =>
    rows.map((r) => r[k]).filter((v): v is string => !!v);
  const byLabel = (label: (k: string) => string | null) => (a: string, b: string) =>
    (label(a) ?? a).localeCompare(label(b) ?? b, 'en');
  const roleLabel = (k: string) => contactRoleLabel(k) ?? k;
  const srcLabel = (k: string) => contactSourceShort(k);

  const roleKeys = inDb(roles, 'role').sort(byLabel(roleLabel));
  const sourceKeys = inDb(sources, 'source').sort(byLabel(srcLabel));
  // What can be picked when editing: what is in use, plus what the form has
  // always offered, so a role nobody has used yet is still one tap away.
  const roleEdit = [...new Set([...roleKeys, ...offered])].sort(byLabel(roleLabel));
  const sourceEdit = [...new Set([...sourceKeys, ...CONTACT_SOURCES])].sort(byLabel(srcLabel));
  return {
    roleFilter: roleKeys.map((k) => ({ value: k, label: roleLabel(k) })),
    sourceFilter: sourceKeys.map((k) => ({ value: k, label: srcLabel(k) })),
    roleEdit: roleEdit.map((k) => ({ value: k, label: roleLabel(k) })),
    sourceEdit: sourceEdit.map((k) => ({ value: k, label: srcLabel(k) })),
    hasNoRole: roles.some((r) => !r.role),
    hasNoSource: sources.some((r) => !r.source),
  };
}

export type PeopleSearchParams = {
  q?: string;
  sort?: string;
  dir?: string;
  role?: string;
  source?: string;
  contacted?: string;
};

export async function PeopleList({
  kind,
  searchParams,
}: {
  kind: ContactKind;
  searchParams: Promise<PeopleSearchParams>;
}) {
  const cfg = KINDS[kind];
  const sp = await searchParams;
  const q = (sp.q ?? '').trim();
  const sort: SortKey = (sp.sort && sp.sort in SORTS ? sp.sort : 'added') as SortKey;
  const dir: 'asc' | 'desc' = sp.dir === 'asc' || sp.dir === 'desc' ? sp.dir : defaultDir(sort);
  // Role and source arrive as the stored key; "-" means "not recorded".
  const role = sp.role === VOCAB_NONE ? VOCAB_NONE : (normaliseVocab(sp.role) ?? '');
  const source = sp.source === VOCAB_NONE ? VOCAB_NONE : (normaliseVocab(sp.source) ?? '');
  const contacted: Contacted =
    cfg.sales && (sp.contacted === 'yes' || sp.contacted === 'no') ? sp.contacted : '';
  const view: View = { q, role, source, contacted, sort, dir };
  const filtered = !!(q || role || source || contacted);

  // Name, company, e-mail — the three things somebody has in hand when they
  // are trying to find a person again a week after an expo.
  const and: Prisma.ContactWhereInput[] = [{ kind }];
  if (q) {
    and.push({
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { company: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
      ],
    });
  }
  if (role) and.push({ role: role === VOCAB_NONE ? null : { equals: role, mode: 'insensitive' } });
  if (source)
    and.push({ source: source === VOCAB_NONE ? null : { equals: source, mode: 'insensitive' } });
  if (contacted) and.push({ contactedAt: contacted === 'yes' ? { not: null } : null });
  const where: Prisma.ContactWhereInput = { AND: and };

  const byName = sort === 'name';
  const [fetched, matching, total, vocab] = await Promise.all([
    prisma.contact.findMany({
      where,
      orderBy: orderFor(sort, dir),
      // The name sort is collated here, not by the database (see below), so it
      // needs everybody who matches before it can cut the page.
      ...(byName ? {} : { take: PAGE_SIZE }),
      select: {
        id: true,
        name: true,
        company: true,
        email: true,
        phone: true,
        role: true,
        source: true,
        notice: true,
        contactedAt: true,
        convertedToClientId: true,
        createdAt: true,
        _count: { select: { tasks: true } },
      },
    }),
    prisma.contact.count({ where }),
    prisma.contact.count({ where: { kind } }),
    vocabulary(kind, cfg.roleOffered),
  ]);

  // The database collates in "C": every capital before every lower-case name,
  // and "Sébastien" after "Svend". Under the name sort that would put "felix"
  // after "Werlen" and split the letter headings, so the name sort is ordered
  // here by the way people read an alphabet: accents and case ignored,
  // A–Z first, anything else (digits, other scripts) together under "#" at the
  // end. Ties fall back to the stored order. The page is cut after sorting.
  const contacts = byName ? sortByName(fetched, dir).slice(0, PAGE_SIZE) : fetched;

  // The filter lists carry the active value even when nobody has it any more
  // (a link sent last week), so the box never shows "All" over a filtered list.
  const withActive = (opts: { value: string; label: string }[], v: string, label: string) =>
    v && v !== VOCAB_NONE && !opts.some((o) => o.value === v) ? [...opts, { value: v, label }] : opts;
  const roleOptions = [
    ...withActive(vocab.roleFilter, role, contactRoleLabel(role) ?? role),
    ...(vocab.hasNoRole ? [{ value: VOCAB_NONE, label: 'Not recorded' }] : []),
  ];
  const sourceOptions = [
    ...withActive(vocab.sourceFilter, source, contactSourceShort(source)),
    ...(vocab.hasNoSource ? [{ value: VOCAB_NONE, label: 'Not recorded' }] : []),
  ];

  const chips: { label: string; href: string }[] = [];
  if (q) chips.push({ label: `Search: “${q}”`, href: hrefFor(cfg.base, view, { q: '' }) });
  if (role)
    chips.push({
      label: `${cfg.roleHeading}: ${role === VOCAB_NONE ? 'not recorded' : contactRoleLabel(role)}`,
      href: hrefFor(cfg.base, view, { role: '' }),
    });
  if (source)
    chips.push({
      label: `From: ${source === VOCAB_NONE ? 'not recorded' : contactSourceShort(source)}`,
      href: hrefFor(cfg.base, view, { source: '' }),
    });
  if (contacted)
    chips.push({
      label: contacted === 'yes' ? 'Contacted' : 'Not contacted yet',
      href: hrefFor(cfg.base, view, { contacted: '' }),
    });
  const countText = `${matching} ${matching === 1 ? 'person matches' : 'people match'}`;
  const subtitle = filtered
    ? `${countText} · ${total} in all`
    : matching > contacts.length
      ? `${contacts.length} shown · ${total} in all`
      : `${total} ${total === 1 ? 'person' : 'people'}`;

  // Letter headings belong to the name sort alone: under any other order the
  // letters would jump about and mean nothing.
  let prevLetter = '';
  const rows = contacts.map((c) => {
    if (sort !== 'name') return { c, head: null as string | null };
    const letter = letterOf(c.name);
    const head = letter !== prevLetter ? letter : null;
    prevLetter = letter;
    return { c, head };
  });

  const colSpan = cfg.sales ? 8 : 6;

  return (
    <div>
      <PageHeader
        title={cfg.title}
        subtitle={subtitle}
        actions={
          <Link href={cfg.newHref} className="hidden md:inline-flex">
            <Button>{cfg.newLabel}</Button>
          </Link>
        }
      />

      <FilterBar
        key={`${q}|${role}|${source}|${contacted}`}
        base={cfg.base}
        q={q}
        role={role}
        source={source}
        contacted={contacted}
        showContacted={cfg.sales}
        sort={sort}
        dir={dir}
        roleLabel={cfg.roleHeading}
        searchLabel={cfg.searchLabel}
        roleOptions={roleOptions}
        sourceOptions={sourceOptions}
      />

      {/* Which filters are on, how many people they leave, and one tap to undo. */}
      <div className={filtered ? 'mb-5 flex flex-wrap items-center gap-2' : 'mb-2'} aria-live="polite">
        {filtered && (
          <>
            <p className="text-sm font-medium text-neutral-800 tabular-nums">{countText}</p>
            {chips.map((c) => (
              <Link
                key={c.label}
                href={c.href}
                aria-label={`Remove filter ${c.label}`}
                className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-brand-200 bg-brand-50 pl-3 pr-3 text-sm font-medium text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <span className="truncate">{c.label}</span>
                <span aria-hidden="true" className="text-base leading-none">
                  ×
                </span>
              </Link>
            ))}
            <Link
              href={`${cfg.base}?sort=${sort}&dir=${dir}`}
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              Clear all
            </Link>
          </>
        )}
      </div>

      {contacts.length === 0 ? (
        <Card className="p-8 sm:p-10 text-center">
          {filtered ? (
            <>
              <p className="font-medium text-neutral-800">Nobody matches these filters</p>
              <p className="mt-1 text-sm text-neutral-500 max-w-md mx-auto">
                {q ? 'The search looks at the name, the company and the e-mail address. ' : ''}
                Remove a filter above, or clear them all to see everybody.
              </p>
              <Link href={cfg.base} className="mt-4 inline-block">
                <Button variant="secondary" size="lg">
                  Show all {cfg.title.toLowerCase()}
                </Button>
              </Link>
            </>
          ) : (
            <>
              <p className="font-medium text-neutral-800">{cfg.emptyTitle}</p>
              <p className="mt-1 text-sm text-neutral-500 max-w-md mx-auto">{cfg.emptyBody}</p>
              <Link href={cfg.newHref} className="mt-4 inline-block">
                <Button size="lg">{cfg.firstLabel}</Button>
              </Link>
            </>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {/* Desktop: an address book in a table. The person is one cell: the
              name leads, the company sits under it. Role and From are the only
              editable cells; e-mail and phone are links, and an empty one is
              an empty cell. Letter headings only under the name sort. */}
          <div className="hidden md:block">
            <table className="w-full table-fixed text-sm">
              <caption className="sr-only">
                {cfg.title}, sorted by {SORTS[sort].label.toLowerCase()},{' '}
                {dir === 'asc' ? 'ascending' : 'descending'}. Role and source can be edited in place;
                open a person to change anything else.
              </caption>
              <thead className="bg-neutral-50 text-left text-neutral-600">
                <tr>
                  <th
                    scope="col"
                    className={
                      cfg.sales
                        ? 'w-[26%] px-2 py-1 font-medium lg:w-[22%]'
                        : 'w-[30%] px-2 py-1 font-medium lg:w-[27%]'
                    }
                  >
                    <span className="flex flex-wrap items-center">
                      <SortLink col="name" label="Name" view={view} base={cfg.base} />
                      <SortLink col="company" label="Company" view={view} base={cfg.base} />
                    </span>
                  </th>
                  <SortTh
                    col="role"
                    label={cfg.roleHeading}
                    view={view}
                    base={cfg.base}
                    className={cfg.sales ? 'w-[13%] lg:w-[11%]' : 'w-[16%] lg:w-[13%]'}
                  />
                  <SortTh
                    col="source"
                    label="From"
                    view={view}
                    base={cfg.base}
                    className={cfg.sales ? 'w-[13%] lg:w-[11%]' : 'w-[16%] lg:w-[13%]'}
                  />
                  {cfg.sales && <Th className="w-[9%] lg:w-[8%]">Contacted</Th>}
                  <Th className={cfg.sales ? 'w-[22%] lg:w-[16%]' : 'w-[30%] lg:w-[20%]'}>E-mail</Th>
                  <Th className="hidden w-[12%] lg:table-cell">Phone</Th>
                  {cfg.sales && <Th className="w-[17%] lg:w-[14%]">Client</Th>}
                  <SortTh
                    col="added"
                    label="Added"
                    view={view}
                    base={cfg.base}
                    className="hidden w-[7%] lg:table-cell"
                  />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {rows.map(({ c, head }) => (
                  <Fragment key={c.id}>
                    {head && (
                      <tr className="bg-neutral-50">
                        <th
                          scope="rowgroup"
                          colSpan={colSpan}
                          className="px-4 py-1.5 text-left text-sm font-semibold text-neutral-700"
                        >
                          {head}
                        </th>
                      </tr>
                    )}
                    <tr className="align-middle hover:bg-neutral-50 focus-within:bg-neutral-50">
                      <td className="px-2 py-2">
                        <Link
                          href={`/contacts/${c.id}`}
                          className="block min-h-11 min-w-0 rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                        >
                          <span className="block truncate text-base font-semibold text-neutral-900">
                            {c.name}
                          </span>
                          {c.company && (
                            <span className="block truncate text-sm text-neutral-600">{c.company}</span>
                          )}
                        </Link>
                      </td>
                      <td className="px-2 py-2">
                        <InlineField
                          id={c.id}
                          field="role"
                          value={c.role}
                          label={cfg.roleHeading}
                          options={vocab.roleEdit}
                          newLabel={cfg.roleEditLabel}
                          labelKind="role"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <InlineField
                          id={c.id}
                          field="source"
                          value={c.source}
                          label="From"
                          options={vocab.sourceEdit}
                          newLabel="New source"
                          labelKind="source"
                        />
                      </td>
                      {cfg.sales && (
                        <td className="px-2 py-2">
                          <ContactedBox id={c.id} name={c.name} contactedAt={c.contactedAt} />
                        </td>
                      )}
                      <td className="px-2 py-2">
                        {c.email && (
                          <a href={`mailto:${c.email}`} className={linkCls} title={c.email}>
                            <span className="truncate">{c.email}</span>
                          </a>
                        )}
                      </td>
                      <td className="hidden px-2 py-2 lg:table-cell">
                        {c.phone &&
                          (telHref(c.phone) ? (
                            <a href={telHref(c.phone)!} className={linkCls}>
                              <span className="truncate tabular-nums">{c.phone}</span>
                            </a>
                          ) : (
                            <span className="text-sm text-neutral-600">{c.phone}</span>
                          ))}
                      </td>
                      {cfg.sales && (
                        <td className="px-2 py-2">
                          <MakeClientButton
                            id={c.id}
                            name={c.name}
                            clientId={c.convertedToClientId}
                          />
                        </td>
                      )}
                      <td className="hidden px-2 py-2 text-xs text-neutral-500 tabular-nums whitespace-nowrap lg:table-cell">
                        {fmtDateShortLux(c.createdAt)}
                      </td>
                    </tr>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phone: one card per person. Nothing to scroll sideways for (§5). */}
          <div className="md:hidden flex flex-wrap items-center gap-2 border-b border-neutral-100 px-4 py-2">
            <span className="text-xs text-neutral-600">Sort</span>
            {(Object.keys(SORTS) as SortKey[]).map((key) => {
              const active = sort === key;
              const nextDir = active ? (dir === 'asc' ? 'desc' : 'asc') : defaultDir(key);
              return (
                <Link
                  key={key}
                  href={hrefFor(cfg.base, view, { sort: key, dir: nextDir })}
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
            {rows.map(({ c, head }) => (
              <Fragment key={c.id}>
                {head && (
                  <li className="bg-neutral-50 px-4 py-1.5">
                    <h2 className="text-sm font-semibold text-neutral-700">{head}</h2>
                  </li>
                )}
                <li className="pb-2">
                  <Link
                    href={`/contacts/${c.id}`}
                    className="block min-h-11 px-4 pb-1 pt-3 active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 break-words text-lg font-semibold leading-snug text-neutral-900">
                        {c.name}
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-neutral-500">
                        {fmtDateShortLux(c.createdAt)}
                      </span>
                    </span>
                    {c.company && (
                      <span className="block break-words text-sm text-neutral-600">{c.company}</span>
                    )}
                  </Link>
                  {(c.email || c.phone) && (
                    <div className="flex flex-wrap gap-x-4 px-4">
                      {c.email && (
                        <a href={`mailto:${c.email}`} className={`${linkCls} break-all`}>
                          {c.email}
                        </a>
                      )}
                      {c.phone &&
                        (telHref(c.phone) ? (
                          <a href={telHref(c.phone)!} className={linkCls}>
                            <span className="tabular-nums">{c.phone}</span>
                          </a>
                        ) : (
                          <span className="inline-flex min-h-11 items-center text-sm text-neutral-600">
                            {c.phone}
                          </span>
                        ))}
                    </div>
                  )}
                  {/* The two editable facts, quiet pills on their own row. */}
                  <div className="grid grid-cols-2 gap-2 px-4">
                    <InlineField
                      id={c.id}
                      field="role"
                      value={c.role}
                      label={cfg.roleHeading}
                      options={vocab.roleEdit}
                      newLabel={cfg.roleEditLabel}
                      labelKind="role"
                      variant="chip"
                    />
                    <InlineField
                      id={c.id}
                      field="source"
                      value={c.source}
                      label="From"
                      options={vocab.sourceEdit}
                      newLabel="New source"
                      labelKind="source"
                      variant="chip"
                    />
                  </div>
                  {/* Did we answer them, and are they a customer yet — the two
                      things the owner does to a lead from the list itself. */}
                  {cfg.sales && (
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2 px-4">
                      <ContactedBox
                        id={c.id}
                        name={c.name}
                        contactedAt={c.contactedAt}
                        variant="chip"
                      />
                      <MakeClientButton
                        id={c.id}
                        name={c.name}
                        clientId={c.convertedToClientId}
                        variant="chip"
                      />
                    </div>
                  )}
                </li>
              </Fragment>
            ))}
          </ul>

          {matching > contacts.length && (
            <p className="border-t border-neutral-100 px-4 py-3 text-xs text-neutral-600">
              The first {contacts.length} are shown, of {matching}. Narrow the list with a filter or
              a search to reach the rest.
            </p>
          )}
        </Card>
      )}

      <MobilePrimaryAction href={cfg.newHref} label={cfg.newLabel} />
    </div>
  );
}
