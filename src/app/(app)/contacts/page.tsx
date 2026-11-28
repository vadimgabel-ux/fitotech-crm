import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { fmtDateShortLux } from '@/lib/date';
import { contactRoleLabel, contactSourceShort } from '@/lib/office';
import { ConsentBadge } from './ConsentNote';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 100;

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? '').trim();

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
      orderBy: [{ createdAt: 'desc' }],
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
    <div className="pb-24 md:pb-0">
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
              <caption className="sr-only">Contacts, most recently added first</caption>
              <thead className="bg-neutral-50 text-left text-neutral-600">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Name · company
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Contact
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Mailing
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    From
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium text-right">
                    Added
                  </th>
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
                      <span className="text-xs text-neutral-500">
                        {[contactRoleLabel(c.role), c.company].filter(Boolean).join(' · ') || '—'}
                      </span>
                    </td>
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
                  <div className="mt-1 text-xs text-neutral-500 break-words">
                    {[
                      c.company,
                      contactRoleLabel(c.role),
                      contactSourceShort(c.source),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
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

      <div className="md:hidden fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Link href="/contacts/new" className="block">
          <Button size="lg" className="w-full">
            New contact
          </Button>
        </Link>
      </div>
    </div>
  );
}
