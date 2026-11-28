import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

// Skeleton in the shape of the real list, so the page doesn't jump when the
// data lands. `animate-pulse` is a no-op under prefers-reduced-motion
// (see globals.css) — the grey blocks simply sit still.
export default function OrdersLoading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Orders" subtitle="Loading…" />
      <Card className="mb-5">
        <div className="p-4 sm:px-6 flex gap-8">
          <div className="animate-pulse">
            <div className="h-3 w-24 bg-neutral-200 rounded" />
            <div className="mt-2 h-7 w-28 bg-neutral-200 rounded" />
          </div>
          <div className="animate-pulse">
            <div className="h-3 w-14 bg-neutral-200 rounded" />
            <div className="mt-2 h-7 w-10 bg-neutral-200 rounded" />
          </div>
        </div>
      </Card>
      <Card className="overflow-hidden">
        <ul className="divide-y divide-neutral-200">
          {[0, 1, 2, 3, 4].map((i) => (
            <li key={i} className="p-4 sm:px-5 sm:py-3.5 animate-pulse">
              <div className="h-4 w-24 bg-neutral-200 rounded" />
              <div className="mt-2 h-3 w-48 bg-neutral-100 rounded" />
            </li>
          ))}
        </ul>
      </Card>
      <p className="sr-only">Loading orders…</p>
    </div>
  );
}
