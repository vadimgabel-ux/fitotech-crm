import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export default function OrderNotFound() {
  return (
    <Card className="p-8 sm:p-10 text-center max-w-lg mx-auto">
      <p className="font-medium text-neutral-900">No such order</p>
      <p className="mt-2 text-sm text-neutral-600">
        That reference isn&apos;t in the CRM. Order references look like{' '}
        <span className="font-medium tabular-nums">F-HH4297</span> — check it against the
        customer&apos;s confirmation e-mail, or search the list.
      </p>
      <div className="mt-6">
        <Link href="/orders">
          <Button>Back to orders</Button>
        </Link>
      </div>
    </Card>
  );
}
