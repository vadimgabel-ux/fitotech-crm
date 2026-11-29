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
  consentState,
} from '@/lib/office';
import { VOCAB_NONE, normaliseVocab } from '@/lib/contact-fields';
import { ConsentBadge } from './ConsentNote';
import { FilterBar } from './FilterBar';
import { InlineField } from './InlineField';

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


type View = { q: string; role: string; source: string; consent: '' | 'yes' | 'limited' | 'none' | 'no'; sort: SortKey; dir: 'asc' | 'desc' };

/** The address for a view, with only the parameters that are set. */
function hrefFor(v: View, over: Partial<View> = {}) {
  const m = { ...v, ...over };
  const params = new URLSearchParams();
  if (m.q) params.set('q', m.q);
  if (m.role) params.set('role', m.role);
  if (m.source) params.set('source', m.source);
  if (m.consent) params.set('consent', m.consent);
  params.set('sort', m.sort);
  params.set('dir', m.dir);
  return `/contacts?${params.toString()}`;
}

const defaultDir = (col: SortKey) => Object.values(SORTS[col].orderBy)[0] as 'asc' | 'desc';

/** A header that sorts. The arrow shows the direction actually in force. */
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
  const nextDir = active ? (view.dir === 'asc' ? 'desc' : 'asc') : defaultDir(col);
  return (
    <th
      scope="col"
      className={`px-2 py-1 font-medium ${className}`}
      aria-sort={active ? (view.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <Link
        href={hrefFor(view, { sort: col, dir: nextDir })}
        className={`inline-flex min-h-11 items-center gap-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
          active ? 'text-neutral-900' : 'hover:text-neutral-900'
        }`}
      >
        {label}
        <span aria-hidden="true" className={active ? '' : 'opacity-0'}>
          {view.dir === 'asc' ? '\u2191' : '\u2193'}
        </span>
      </Link>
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
async function vocabulary() {
  const [roles, sources] = await Promise.all([
    prisma.contact.groupBy({ by: ['role'], _count: { _all: true } }),
    prisma.contact.groupBy({ by: ['source'], _count: { _all: true } }),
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
  const roleEdit = [...new Set([...roleKeys, ...CONTACT_ROLES])].sort(byLabel(roleLabel));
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

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    sort?: string;
    dir?: string;
    role?: string;
    source?: string;
    consent?: string;
  }>;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? '').trim();
  const sort: SortKey = (sp.sort && sp.sort in SORTS ? sp.sort : 'added') as SortKey;
  const dir: 'asc' | 'desc' =
    sp.dir === 'asc' || sp.dir === 'desc' ? sp.dir : defaultDir(sort);
  // Role and source arrive as the stored key; "-" means "not recorded".
  const role = sp.role === VOCAB_NONE ? VOCAB_NONE : (normaliseVocab(sp.role) ?? '');
  const source = sp.source === VOCAB_NONE ? VOCAB_NONE : (normaliseVocab(sp.source) ?? '');
  // yes = may write, limited = one automatic mail only, none = no consent.
  // "no" is the older two-state spelling: everybody who may not be written to.
  const consent =
    sp.consent === 'yes' || sp.consent === 'limited' || sp.consent === 'none' || sp.consent === 'no'
      ? sp.consent
      : '';
  const view: View = { q, role, source, consent, sort, dir };
  const filtered = !!(q || role || source || consent);

  // Name, company, e-mail — the three things somebody has in hand when they
  // are trying to find a person again a week after an expo.
  const and: Prisma.ContactWhereInput[] = [];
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
  if (consent) {
    // Permission lives in a sentence, read in code (readConsent), not in a
    // column, so it cannot be a WHERE clause: read id and sentence for
    // everybody the other filters leave, then keep the ids that answer yes/no.
    const rows = await prisma.contact.findMany({
      where: { AND: and },
      select: { id: true, notice: true },
    });
    const keep = (st: ReturnType<typeof consentState>) =>
      consent === 'no' ? st !== 'granted' : st === { yes: 'granted', limited: 'limited', none: 'none' }[consent];
    and.push({ id: { in: rows.filter((r) => keep(consentState(r.notice))).map((r) => r.id) } });
  }
  const where: Prisma.ContactWhereInput = and.length ? { AND: and } : {};

  const [contacts, matching, total, vocab] = await Promise.all([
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
    vocabulary(),
  ]);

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
  if (q) chips.push({ label: `Search: “${q}”`, href: hrefFor(view, { q: '' }) });
  if (role)
    chips.push({
      label: `Role: ${role === VOCAB_NONE ? 'not recorded' : contactRoleLabel(role)}`,
      href: hrefFor(view, { role: '' }),
    });
  if (source)
    chips.push({
      label: `From: ${source === VOCAB_NONE ? 'not recorded' : contactSourceShort(source)}`,
      href: hrefFor(view, { source: '' }),
    });
  if (consent)
    chips.push({
      label: `Permission: ${
        { yes: 'may write', limited: 'one automatic mail only', none: 'no e-mail consent', no: 'may not write' }[consent]
      }`,
      href: hrefFor(view, { consent: '' }),
    });

  const countText = `${matching} ${matching === 1 ? 'person matches' : 'people match'}`;
  const subtitle = filtered
    ? `${countText} · ${total} in all`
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

      <FilterBar
        key={`${q}|${role}|${source}|${consent}`}
        q={q}
        role={role}
        source={source}
        consent={consent}
        sort={sort}
        dir={dir}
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
              href={`/contacts?sort=${sort}&dir=${dir}`}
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
                {q
                  ? 'The search looks at the name, the company and the e-mail address. '
                  : ''}
                Remove a filter above, or clear them all to see everybody.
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
          {/* Desktop: a table. Fixed layout, so a long e-mail is cut with an
              ellipsis in its own column instead of pushing the others around.
              Phone, source and date appear from lg; the badge never wraps. */}
          <div className="hidden md:block">
            <table className="w-full table-fixed text-sm">
              <caption className="sr-only">
                Contacts, sorted by {SORTS[sort].label.toLowerCase()},{' '}
                {dir === 'asc' ? 'ascending' : 'descending'}. Name, company, role, source, e-mail
                and phone can be edited in place.
              </caption>
              <thead className="bg-neutral-50 text-left text-neutral-600">
                <tr>
                  <SortTh col="name" label="Name" view={view} className="w-[22%] lg:w-[14%]" />
                  <SortTh col="role" label="Role" view={view} className="w-[14%] lg:w-[11%]" />
                  <SortTh col="company" label="Company" view={view} className="w-[19%] lg:w-[12%]" />
                  <Th className="w-[25%] lg:w-[15%]">E-mail</Th>
                  <Th className="hidden w-[11.5%] lg:table-cell">Phone</Th>
                  <Th className="w-[20%] lg:w-[12.5%]">May write?</Th>
                  <Th className="hidden w-[11.5%] lg:table-cell">From</Th>
                  <SortTh col="added" label="Added" view={view} className="hidden w-[6%] lg:table-cell" />
                  <th scope="col" className="w-12 px-1 py-3">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {contacts.map((c) => (
                  <tr key={c.id} className="align-top hover:bg-neutral-50 focus-within:bg-neutral-50">
                    <td className="px-2 py-1.5">
                      <InlineField id={c.id} field="name" value={c.name} label="Name" />
                    </td>
                    <td className="px-2 py-1.5">
                      <InlineField
                        id={c.id}
                        field="role"
                        value={c.role}
                        label="Role"
                        options={vocab.roleEdit}
                        newLabel="New role"
                        labelKind="role"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <InlineField id={c.id} field="company" value={c.company} label="Company" />
                    </td>
                    <td className="px-2 py-1.5">
                      <InlineField
                        id={c.id}
                        field="email"
                        value={c.email}
                        label="E-mail"
                        type="email"
                        inputMode="email"
                        autoComplete="off"
                      />
                    </td>
                    <td className="hidden px-2 py-1.5 lg:table-cell">
                      <InlineField
                        id={c.id}
                        field="phone"
                        value={c.phone}
                        label="Phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="off"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <span className="flex min-h-11 items-center">
                        <ConsentBadge notice={c.notice} />
                      </span>
                    </td>
                    <td className="hidden px-2 py-1.5 lg:table-cell">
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
                    <td className="hidden px-2 py-1.5 text-neutral-500 tabular-nums whitespace-nowrap lg:table-cell">
                      <span className="flex min-h-11 items-center">{fmtDateShortLux(c.createdAt)}</span>
                    </td>
                    <td className="px-2 py-1.5">
                      <Link
                        href={`/contacts/${c.id}`}
                        aria-label={`Open ${c.name}${c._count.tasks ? `, ${c._count.tasks} task${c._count.tasks === 1 ? '' : 's'}` : ''}`}
                        title={c._count.tasks ? `${c._count.tasks} task${c._count.tasks === 1 ? '' : 's'}` : 'Open'}
                        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-brand-700 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        <span aria-hidden="true">→</span>
                      </Link>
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
                  className="block p-4 pb-2 min-h-11 active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 font-medium text-neutral-900 break-words">
                      {c.name}
                    </span>
                    <ConsentBadge notice={c.notice} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700">
                      {contactRoleLabel(c.role) ?? 'No role'}
                    </span>
                    <span className="min-w-0 text-xs text-neutral-500 break-words">
                      {[c.company, contactSourceShort(c.source)].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                </Link>
                {/* Editing is a labelled form-like block, not a 30 px box
                    wedged beside text (§5, rule 6). */}
                <details className="group px-4 pb-3">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-lg border border-neutral-200 px-3 text-sm font-medium text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 [&::-webkit-details-marker]:hidden">
                    <span>Edit details</span>
                    <span aria-hidden="true" className="text-neutral-500 group-open:rotate-180">
                      ▾
                    </span>
                  </summary>
                  <div className="mt-3 space-y-3">
                    <InlineField id={c.id} field="name" value={c.name} label="Name" stacked />
                    <InlineField id={c.id} field="company" value={c.company} label="Company" stacked />
                    <InlineField
                      id={c.id}
                      field="role"
                      value={c.role}
                      label="Role"
                      options={vocab.roleEdit}
                      newLabel="New role"
                        labelKind="role"
                      stacked
                    />
                    <InlineField
                      id={c.id}
                      field="source"
                      value={c.source}
                      label="From"
                      options={vocab.sourceEdit}
                      newLabel="New source"
                      labelKind="source"
                      stacked
                    />
                    <InlineField
                      id={c.id}
                      field="email"
                      value={c.email}
                      label="E-mail"
                      type="email"
                      inputMode="email"
                      autoComplete="off"
                      stacked
                    />
                    <InlineField
                      id={c.id}
                      field="phone"
                      value={c.phone}
                      label="Phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="off"
                      stacked
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>

          {matching > contacts.length && (
            <p className="border-t border-neutral-100 px-4 py-3 text-xs text-neutral-500">
              The first {contacts.length} are shown, of {matching}. Narrow the list with a filter or
              a search to reach the rest.
            </p>
          )}
        </Card>
      )}

      <MobilePrimaryAction href="/contacts/new" label="New contact" />
    </div>
  );
}
