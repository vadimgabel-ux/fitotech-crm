import Link from 'next/link';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { usedVocab } from '@/lib/contact-vocab';
import { isContactKind, type ContactKind } from '@/lib/lead-merge';
import { ContactForm } from '../ContactForm';

export const dynamic = 'force-dynamic';

// A new person, two ways.
//
// Scan used to be a section of People, beside Leads and Clients, as though
// photographing a card were a place you go rather than a way of starting
// something. It is a way of starting this: so the screen that starts a lead
// offers both, the typing one open in front of you and the camera one tap
// away — and /scan is still a working URL for the bookmark on his phone.

export default async function NewPersonPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string }>;
}) {
  const sp = await searchParams;
  const kind: ContactKind = isContactKind(sp.kind) ? sp.kind : 'lead';
  const isSupplier = kind === 'supplier';
  const { roles, sources } = await usedVocab();

  return (
    <div className="max-w-md mx-auto">
      <Link
        href={isSupplier ? '/suppliers' : '/contacts'}
        className="inline-flex items-center min-h-11 -ml-1 px-1 text-sm text-neutral-500 hover:text-brand-700 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        ← {isSupplier ? 'Suppliers' : 'Leads'}
      </Link>
      <PageHeader
        title={isSupplier ? 'New supplier' : 'New lead'}
        subtitle={
          isSupplier
            ? 'Somebody we buy from — seeds, substrate, parts.'
            : 'Somebody we are working towards a sale.'
        }
      />

      {!isSupplier && (
        <Card className="mb-4">
          <CardBody className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium text-neutral-900">Have the card in your hand?</p>
              <p className="mt-0.5 text-sm text-neutral-600 max-w-prose">
                Photograph it and the fields are filled in for you to check. Nothing is saved until
                you say so.
              </p>
            </div>
            <Link
              href="/scan"
              className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-neutral-200 bg-white px-5 text-[15px] font-semibold text-brand-700 hover:border-brand-400 active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
            >
              Photograph a card
            </Link>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody>
          {!isSupplier && (
            <p className="mb-4 text-sm text-neutral-600">Or type it in:</p>
          )}
          <ContactForm roles={roles} sources={sources} kind={kind} />
        </CardBody>
      </Card>
    </div>
  );
}
