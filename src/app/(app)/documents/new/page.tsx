import Link from 'next/link';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { DocumentForm } from '../DocumentForm';

export const dynamic = 'force-dynamic';

export default function NewDocumentPage() {
  return (
    <div className="max-w-md mx-auto">
      <Link
        href="/documents"
        className="inline-flex items-center min-h-11 -ml-1 px-1 text-sm text-neutral-500 hover:text-brand-700 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        ← Documents
      </Link>
      <PageHeader title="New document" subtitle="A brochure, a price list, or a link to one." />
      <Card>
        <CardBody>
          <DocumentForm />
        </CardBody>
      </Card>
    </div>
  );
}
