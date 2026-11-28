import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

export default function TaskDetailLoading() {
  return (
    <div className="max-w-3xl mx-auto" aria-busy="true">
      <PageHeader title="Task" subtitle="Loading…" />
      <Card className="mb-5">
        <CardBody>
          <div className="h-7 w-24 animate-pulse rounded-full bg-neutral-200" />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i}>
                <div className="h-3 w-16 animate-pulse rounded bg-neutral-100" />
                <div className="mt-2 h-4 w-32 animate-pulse rounded bg-neutral-200" />
              </div>
            ))}
          </div>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <div className="h-3 w-20 animate-pulse rounded bg-neutral-100" />
          <div className="mt-3 h-4 w-full animate-pulse rounded bg-neutral-200" />
          <div className="mt-2 h-4 w-4/5 animate-pulse rounded bg-neutral-200" />
        </CardBody>
      </Card>
      <p className="sr-only">Loading the task…</p>
    </div>
  );
}
