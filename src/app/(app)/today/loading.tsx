import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

// The skeleton of the real shape, not a spinner: the same list of rows, each
// with the number block and the phrase beside it, at the height they land at.
// Nothing moves when the data arrives. (§7, §11)
export default function TodayLoading() {
  return (
    <div aria-busy="true">
      <PageHeader title="Today" subtitle="Loading…" />
      <Card className="overflow-hidden">
        <ul className="divide-y divide-gray-100">
          {[0, 1, 2].map((i) => (
            <li key={i} className="py-1">
              <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
                <div className="h-6 w-10 shrink-0 animate-pulse rounded bg-gray-200" />
                <div className="h-4 w-48 max-w-full animate-pulse rounded bg-gray-100" />
              </div>
              <div className="pb-1">
                {[0, 1].map((j) => (
                  <div key={j} className="flex min-h-11 items-center pl-[4.25rem] pr-4 sm:pl-[5.25rem]">
                    <div className="h-3 w-40 max-w-full animate-pulse rounded bg-gray-100" />
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <p className="sr-only" aria-live="polite">
        Loading today…
      </p>
    </div>
  );
}
