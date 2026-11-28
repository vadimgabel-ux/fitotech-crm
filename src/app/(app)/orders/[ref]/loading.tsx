import { Card } from '@/components/ui/Card';

export default function OrderDetailLoading() {
  return (
    <div className="max-w-3xl mx-auto" aria-busy="true">
      <div className="h-11 flex items-center text-sm text-neutral-400">← Orders</div>
      <div className="animate-pulse mb-5">
        <div className="h-8 w-40 bg-neutral-200 rounded" />
        <div className="mt-2 h-3 w-56 bg-neutral-100 rounded" />
      </div>
      <Card className="mb-5">
        <div className="p-4 sm:p-6 animate-pulse space-y-3">
          <div className="h-5 w-24 bg-neutral-200 rounded-full" />
          <div className="h-3 w-full max-w-sm bg-neutral-100 rounded" />
          <div className="h-11 w-40 bg-neutral-200 rounded-full" />
        </div>
      </Card>
      <Card className="mb-5">
        <div className="p-4 sm:p-6 animate-pulse space-y-2">
          <div className="h-3 w-full bg-neutral-100 rounded" />
          <div className="h-3 w-5/6 bg-neutral-100 rounded" />
          <div className="h-3 w-2/3 bg-neutral-100 rounded" />
        </div>
      </Card>
      <p className="sr-only">Loading order…</p>
    </div>
  );
}
