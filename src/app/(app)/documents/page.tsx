import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { MobilePrimaryAction } from '@/components/MobilePrimaryAction';
import { fmtDateShortLux } from '@/lib/date';
import { fmtFileSize } from '@/lib/bytes';
import { documentKindLabel } from '@/lib/office';
import { storedFileStates } from '@/lib/uploads';

export const dynamic = 'force-dynamic';

export default async function DocumentsPage() {
  const documents = await prisma.document.findMany({
    orderBy: [{ createdAt: 'desc' }],
    take: 200,
    select: {
      id: true,
      title: true,
      description: true,
      kind: true,
      url: true,
      filename: true,
      stored: true,
      mime: true,
      size: true,
      createdAt: true,
      createdBy: { select: { name: true } },
    },
  });

  // Which of these are actually on disk. Seven rows, one stat each — cheap,
  // and it is the difference between offering a download that works and
  // offering one that 404s.
  const fileStates = await storedFileStates(documents.map((d) => d.stored));
  const stateOf = (stored: string | null) =>
    stored ? fileStates.get(stored) ?? 'missing' : 'unstorable';
  const missingFiles = documents.filter(
    (d) => d.kind !== 'link' && stateOf(d.stored) !== 'ok',
  ).length;

  return (
    <div>
      <PageHeader
        title="Documents"
        subtitle={`${documents.length} ${documents.length === 1 ? 'item' : 'items'}`}
        actions={
          <Link href="/documents/new" className="hidden md:inline-flex">
            <Button>New document</Button>
          </Link>
        }
      />

      {missingFiles > 0 && (
        <p
          role="status"
          className="mb-5 max-w-prose rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <span className="font-semibold tabular-nums">{missingFiles}</span> of these{' '}
          {missingFiles === 1 ? 'has' : 'have'} no file on the server. The CRM still knows the name,
          type and size, and the stored name is shown so the file can be found by hand.
        </p>
      )}

      {documents.length === 0 ? (
        <Card className="p-8 sm:p-10 text-center">
          <p className="font-medium text-neutral-800">Nothing on the shelf</p>
          <p className="mt-1 text-sm text-neutral-500 max-w-md mx-auto">
            This is where the brochures, price lists and shared links live, so nobody has to go
            looking through a chat for the current one.
          </p>
          <Link href="/documents/new" className="mt-4 inline-block">
            <Button size="lg">Add the first document</Button>
          </Link>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {/* Desktop: a table. */}
          <div className="hidden md:block">
            <table className="w-full text-sm">
              <caption className="sr-only">Documents, most recently added first</caption>
              <thead className="bg-neutral-50 text-left text-neutral-600">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Title
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Kind
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Where it is
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium text-right">
                    Size
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium text-right">
                    Added
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {documents.map((d) => (
                  <tr key={d.id} className="hover:bg-neutral-50 focus-within:bg-neutral-50">
                    <td className="px-4 py-2.5">
                      <Link
                        href={`/documents/${d.id}/edit`}
                        className="block rounded font-medium text-neutral-900 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        {d.title}
                      </Link>
                      {d.description && (
                        <span className="text-xs text-neutral-500">{d.description}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-neutral-700">
                      {documentKindLabel(d.kind)}
                      {d.mime && (
                        <span className="block text-xs text-neutral-500">{d.mime}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {d.kind === 'link' && d.url ? (
                        <a
                          href={d.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="break-all rounded text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                        >
                          Open ↗
                        </a>
                      ) : stateOf(d.stored) === 'ok' ? (
                        <>
                          <a
                            href={`/documents/${d.id}/file`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                          >
                            Open ↗
                          </a>
                          <a
                            href={`/documents/${d.id}/file?download=1`}
                            className="ml-3 rounded text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                          >
                            Download
                          </a>
                          <span className="block break-all text-xs text-neutral-500">
                            {d.stored}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="block text-amber-800">
                            {stateOf(d.stored) === 'unconfigured'
                              ? 'File storage is not set up on this server'
                              : d.stored
                                ? 'Missing from the server'
                                : 'No file name recorded'}
                          </span>
                          {d.stored && (
                            <span className="block break-all text-xs text-neutral-500">
                              {d.stored}
                            </span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-neutral-700">
                      {d.kind === 'link' ? '—' : fmtFileSize(d.size)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap text-neutral-500">
                      {fmtDateShortLux(d.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phone: one card per document. */}
          <ul className="md:hidden divide-y divide-neutral-100">
            {documents.map((d) => (
              <li key={d.id} className="p-4">
                <Link
                  href={`/documents/${d.id}/edit`}
                  className="block min-h-11 rounded-lg -m-1 p-1 active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 break-words font-medium text-neutral-900">
                      {d.title}
                    </span>
                    <span className="shrink-0 tabular-nums text-sm text-neutral-700">
                      {d.kind === 'link' ? 'Link' : fmtFileSize(d.size)}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-neutral-500">
                    {documentKindLabel(d.kind)} · {fmtDateShortLux(d.createdAt)}
                    {d.createdBy ? ` · ${d.createdBy.name}` : ''}
                  </div>
                </Link>

                {d.kind === 'link' && d.url ? (
                  <a
                    href={d.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex min-h-11 items-center break-all rounded-lg px-1 text-sm text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    Open the link ↗
                  </a>
                ) : stateOf(d.stored) === 'ok' ? (
                  <div className="mt-1 flex gap-2">
                    <a
                      href={`/documents/${d.id}/file`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center rounded-full border border-neutral-200 px-4 text-sm font-semibold text-brand-700 active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      Open
                    </a>
                    <a
                      href={`/documents/${d.id}/file?download=1`}
                      className="inline-flex min-h-11 items-center rounded-full border border-neutral-200 px-4 text-sm font-medium text-neutral-700 active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      Save
                    </a>
                  </div>
                ) : (
                  <p className="mt-2 break-all text-xs text-amber-800">
                    {stateOf(d.stored) === 'unconfigured'
                      ? 'File storage is not set up on this server yet.'
                      : d.stored
                        ? `Missing from the server — nothing called ${d.stored} is in the upload directory.`
                        : 'No file name was ever recorded for this one.'}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <MobilePrimaryAction href="/documents/new" label="New document" />
    </div>
  );
}
