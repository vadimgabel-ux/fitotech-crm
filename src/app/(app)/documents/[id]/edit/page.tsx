import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { fmtDateTimeLux } from '@/lib/date';
import { fmtFileSize } from '@/lib/bytes';
import { storedFileState } from '@/lib/uploads';
import { DocumentForm } from '../../DocumentForm';
import { deleteDocument } from '../../actions';

export const dynamic = 'force-dynamic';

export default async function EditDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const doc = await prisma.document.findUnique({
    where: { id },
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
  if (!doc) notFound();

  // The file itself, if this row has one: offered here rather than described.
  const fileState = doc.kind === 'link' ? null : await storedFileState(doc.stored);

  return (
    <div className="max-w-md mx-auto">
      <Link
        href="/documents"
        className="inline-flex items-center min-h-11 -ml-1 px-1 text-sm text-neutral-500 hover:text-brand-700 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        ← Documents
      </Link>
      <PageHeader
        title="Edit document"
        subtitle={`Added ${fmtDateTimeLux(doc.createdAt)}${doc.createdBy ? ` by ${doc.createdBy.name}` : ''}`}
      />
      {fileState && (
        <Card className="mb-5">
          <CardBody>
            <div className="mb-2 text-xs uppercase tracking-wide text-neutral-500">The file</div>
            <p className="break-words text-[15px] font-medium text-neutral-900">
              {doc.filename ?? doc.stored ?? 'No file name recorded'}
            </p>
            <p className="mt-0.5 text-xs tabular-nums text-neutral-500">
              {[doc.mime, fmtFileSize(doc.size)].filter(Boolean).join(' · ')}
            </p>

            {fileState === 'ok' ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={`/documents/${doc.id}/file`} target="_blank" rel="noopener noreferrer">
                  <Button size="md">Open</Button>
                </a>
                <a href={`/documents/${doc.id}/file?download=1`}>
                  <Button size="md" variant="secondary">
                    Download
                  </Button>
                </a>
              </div>
            ) : (
              <p className="mt-3 max-w-prose rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                {fileState === 'unconfigured'
                  ? 'File storage is not set up on this server yet, so there is nothing to open.'
                  : doc.stored
                    ? `Nothing called ${doc.stored} is in the upload directory, so this file cannot be opened. The record below is intact.`
                    : 'This record never had a stored file name, so there is nothing to open.'}
              </p>
            )}
          </CardBody>
        </Card>
      )}

      <Card className="mb-5">
        <CardBody>
          <DocumentForm initial={doc} />
        </CardBody>
      </Card>

      <Card className="border-red-100">
        <CardBody>
          <div className="mb-2 text-xs uppercase tracking-wide text-neutral-500">Remove</div>
          <p className="text-sm text-neutral-600 max-w-prose">
            This removes the CRM&apos;s record of the document. Any file on the old hub&apos;s disk is left
            where it is.
          </p>
          <form action={deleteDocument} className="mt-3">
            <input type="hidden" name="id" value={doc.id} />
            <ConfirmSubmitButton
              variant="secondary"
              className="text-red-700 border-red-200 hover:border-red-400 hover:text-red-800"
              title="Delete this document record?"
              consequence={
                <>
                  <span className="font-semibold">{doc.title}</span> is removed from the shelf and
                  nobody will find it here again. This cannot be undone.
                  {doc.kind === 'link'
                    ? ' The page it points at is not affected.'
                    : ' The file itself stays on the old hub, under its stored name.'}
                </>
              }
              confirmLabel="Delete document"
              cancelLabel="Keep it"
              pendingLabel="Deleting…"
            >
              Delete this document
            </ConfirmSubmitButton>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
