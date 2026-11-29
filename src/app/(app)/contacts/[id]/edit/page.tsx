import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { usedVocab } from '@/lib/contact-vocab';
import { ContactForm } from '../../ContactForm';

export const dynamic = 'force-dynamic';

export default async function EditContactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const contact = await prisma.contact.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      company: true,
      email: true,
      phone: true,
      role: true,
      lang: true,
      owner: true,
      eventTag: true,
      source: true,
      notice: true,
      mailed: true,
      note: true,
    },
  });
  if (!contact) notFound();
  const { roles, sources } = await usedVocab();

  return (
    <div className="max-w-md mx-auto">
      <Link
        href={`/contacts/${contact.id}`}
        className="inline-flex items-center min-h-11 -ml-1 px-1 text-sm text-neutral-500 hover:text-brand-700 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        ← Back to the contact
      </Link>
      <PageHeader title="Edit contact" />
      <Card>
        <CardBody>
          <ContactForm initial={contact} roles={roles} sources={sources} />
        </CardBody>
      </Card>
    </div>
  );
}
