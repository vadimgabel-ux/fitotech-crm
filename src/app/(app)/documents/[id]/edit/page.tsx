import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { fmtDateTimeLux } from '@/lib/date';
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
