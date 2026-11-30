import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

export default function LeadArchiveLoading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Cold campaign archive" subtitle="Loading…" />
      <div className="mb-5 h-20 w-full animate-pulse rounded-xl bg-neutral-100" />
      <Card className="overflow-hidden">
        <ul className="divide-y divide-neutral-100">
          {[0, 1, 2, 3, 4].map((i) => (
            <li key={i} className="p-4">
              <div className="h-4 w-1/2 animate-pulse rounded bg-neutral-200" />
              <div className="mt-2 h-3 w-2/3 animate-pulse rounded bg-neutral-100" />
            </li>
          ))}
        </ul>
      </Card>
      <p className="sr-only">Loading the cold campaign archive…</p>
    </div>
  );
}
