import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

export default function EditContactLoading() {
  return (
    <div className="max-w-md mx-auto" aria-busy="true">
      <PageHeader title="Edit contact" subtitle="Loading…" />
      <Card>
        <CardBody className="space-y-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i}>
              <div className="h-3 w-24 animate-pulse rounded bg-neutral-100" />
              <div className="mt-2 h-11 w-full animate-pulse rounded-lg bg-neutral-200" />
            </div>
          ))}
        </CardBody>
      </Card>
      <p className="sr-only">Loading the form…</p>
    </div>
  );
}
