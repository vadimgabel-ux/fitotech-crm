import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

// Every page here is force-dynamic, so without this a tap on the nav produces
// nothing visible until the server answers — and then the user taps again
// (ui-guidelines §7). Same shape as the page: the three views, then the rows.
export default function TasksLoading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Tasks" subtitle="Loading…" />
      <div className="mb-5 grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[4.5rem] animate-pulse rounded-2xl bg-neutral-100" />
        ))}
      </div>
      <Card className="overflow-hidden">
        <ul className="divide-y divide-neutral-100">
          {[0, 1, 2, 3, 4].map((i) => (
            <li key={i} className="flex items-center gap-3 px-3 py-2.5">
              <div className="h-6 w-6 shrink-0 animate-pulse rounded-full bg-neutral-200" />
              <div className="flex-1">
                <div className="h-4 w-2/3 animate-pulse rounded bg-neutral-200" />
                <div className="mt-2 h-3 w-1/3 animate-pulse rounded bg-neutral-100" />
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <p className="sr-only">Loading tasks…</p>
    </div>
  );
}
