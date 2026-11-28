import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { fmtDateShortLux } from '@/lib/date';
import { fmtFileSize } from '@/lib/bytes';
import { documentKindLabel } from '@/lib/office';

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

  const pendingFiles = documents.filter((d) => d.kind !== 'link').length;

  return (
    <div className="pb-24 md:pb-0">
      <PageHeader
        title="Documents"
        subtitle={`${documents.length} ${documents.length === 1 ? 'item' : 'items'}`}
        actions={
          <Link href="/documents/new" className="hidden md:inline-flex">
            <Button>New document</Button>
          </Link>
        }
      />

      {pendingFiles > 0 && (
        <p
          role="status"
          className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 max-w-prose"
        >
          <span className="font-semibold tabular-nums">{pendingFiles}</span> of these are files that
          still live on the old hub. The CRM knows their name, type and size, but cannot hand them
          to you until file storage is set up on the server — the stored name is shown so they can
          be found by hand in the meantime.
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
                      ) : (
                        <>
                          <span className="block break-all text-neutral-700">
                            {d.stored ?? d.filename ?? 'No file name recorded'}
                          </span>
                          <span className="block text-xs text-amber-800">Not downloadable yet</span>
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
                ) : (
                  <p className="mt-2 text-xs text-amber-800 break-all">
                    Not downloadable yet — stored on the old hub as{' '}
                    <span className="font-medium">{d.stored ?? 'an unknown name'}</span>.
                  </p>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="md:hidden fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Link href="/documents/new" className="block">
          <Button size="lg" className="w-full">
            New document
          </Button>
        </Link>
      </div>
    </div>
  );
}
