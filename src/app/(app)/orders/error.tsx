'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

// Any throw from the orders pages or their server actions lands here instead of
// a blank screen: say what happened, offer the two ways out (retry / go back).
export default function OrdersError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[orders]', error);
  }, [error]);

  return (
    <Card className="p-8 sm:p-10 text-center max-w-lg mx-auto">
      <p className="font-medium text-neutral-900">Something went wrong</p>
      <p className="mt-2 text-sm text-neutral-600 break-words">
        {error.message || 'The orders page could not be loaded.'}
      </p>
      <div className="mt-6 flex flex-wrap gap-2 justify-center">
        <Button onClick={() => reset()}>Try again</Button>
        <Link href="/orders">
          <Button variant="secondary">Back to orders</Button>
        </Link>
      </div>
      {error.digest && (
        <p className="mt-4 text-[11px] text-neutral-400">Reference {error.digest}</p>
      )}
    </Card>
  );
}
