import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

export default function ContactDetailLoading() {
  return (
    <div className="max-w-3xl mx-auto" aria-busy="true">
      <PageHeader title="Contact" subtitle="Loading…" />
      <div className="mb-5 h-28 w-full animate-pulse rounded-2xl bg-neutral-200" />
      <Card>
        <CardBody>
          <div className="h-3 w-28 animate-pulse rounded bg-neutral-100" />
          <div className="mt-3 h-4 w-56 animate-pulse rounded bg-neutral-200" />
          <div className="mt-2 h-4 w-40 animate-pulse rounded bg-neutral-200" />
        </CardBody>
      </Card>
      <p className="sr-only">Loading the contact…</p>
    </div>
  );
}
