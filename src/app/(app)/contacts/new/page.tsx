import Link from 'next/link';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { usedVocab } from '@/lib/contact-vocab';
import { ContactForm } from '../ContactForm';

export const dynamic = 'force-dynamic';

export default async function NewContactPage() {
  const { roles, sources } = await usedVocab();
  return (
    <div className="max-w-md mx-auto">
      <Link
        href="/contacts"
        className="inline-flex items-center min-h-11 -ml-1 px-1 text-sm text-neutral-500 hover:text-brand-700 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        ← Contacts
      </Link>
      <PageHeader title="New contact" subtitle="Somebody met at a stand, or handed over a card." />
      <Card>
        <CardBody>
          <ContactForm roles={roles} sources={sources} />
        </CardBody>
      </Card>
    </div>
  );
}
