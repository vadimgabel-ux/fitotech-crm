import { PageHeader } from '@/components/ui/PageHeader';

// The capture tile is the whole page, so the skeleton is the capture tile:
// a tap on the nav gets an immediate, correctly shaped response instead of
// nothing (ui-guidelines §7).
export default function ScanLoading() {
  return (
    <div className="max-w-3xl mx-auto" aria-busy="true">
      <PageHeader title="Scan a card" subtitle="Loading…" />
      <div className="h-[11rem] w-full animate-pulse rounded-2xl bg-gray-100" />
      <div className="mt-4 mx-auto h-11 w-48 animate-pulse rounded-full bg-gray-100" />
      <p className="sr-only">Loading the scanner…</p>
    </div>
  );
}
