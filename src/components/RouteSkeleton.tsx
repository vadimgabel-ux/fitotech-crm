import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

// The body of every segment's loading.tsx: the page's own chrome plus skeleton
// rows at roughly the real row height, so a tap on the nav produces a visible
// response immediately instead of nothing at all. Every page in this app is
// force-dynamic, so without this the user taps again — and on a form-bearing
// page a second tap is a second submit. (ui-guidelines §7, §11)
//
// `animate-pulse` is a no-op under prefers-reduced-motion (globals.css): the
// grey blocks simply sit still.
export function RouteSkeleton({
  title,
  rows = 5,
  rowHeight = 'h-[4.5rem]',
  filters = false,
  tiles = 0,
}: {
  title: string;
  rows?: number;
  rowHeight?: string;
  filters?: boolean;
  tiles?: number;
}) {
  return (
    <div aria-busy="true">
      <PageHeader title={title} subtitle="Loading…" />

      {tiles > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-5">
          {Array.from({ length: tiles }).map((_, i) => (
            <div key={i} className="rounded-xl bg-gray-100 p-3 animate-pulse">
              <div className="h-3 w-16 bg-gray-200 rounded" />
              <div className="mt-2 h-7 w-12 bg-gray-200 rounded" />
            </div>
          ))}
        </div>
      )}

      {filters && (
        <div className="flex flex-wrap gap-2 mb-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-11 w-24 rounded-full bg-gray-100 animate-pulse" />
          ))}
        </div>
      )}

      <Card className="overflow-hidden">
        <ul className="divide-y divide-gray-100">
          {Array.from({ length: rows }).map((_, i) => (
            <li key={i} className={`p-4 animate-pulse ${rowHeight}`}>
              <div className="h-4 w-40 max-w-full bg-gray-200 rounded" />
              <div className="mt-2 h-3 w-56 max-w-full bg-gray-100 rounded" />
            </li>
          ))}
        </ul>
      </Card>

      <p className="sr-only" aria-live="polite">
        Loading {title.toLowerCase()}…
      </p>
    </div>
  );
}

// The same idea for a single-record page: header, then a couple of card-shaped
// blocks rather than a list.
export function DetailSkeleton({ title, cards = 2 }: { title: string; cards?: number }) {
  return (
    <div aria-busy="true" className="max-w-3xl mx-auto">
      <PageHeader title={title} subtitle="Loading…" />
      {Array.from({ length: cards }).map((_, i) => (
        <Card key={i} className="mb-5">
          <div className="p-4 sm:p-6 animate-pulse space-y-3">
            <div className="h-4 w-32 bg-gray-200 rounded" />
            <div className="h-3 w-full bg-gray-100 rounded" />
            <div className="h-3 w-5/6 bg-gray-100 rounded" />
            <div className="h-3 w-2/3 bg-gray-100 rounded" />
          </div>
        </Card>
      ))}
      <p className="sr-only" aria-live="polite">
        Loading…
      </p>
    </div>
  );
}
