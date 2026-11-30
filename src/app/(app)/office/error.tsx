'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export default function OfficeError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[office]', error);
  }, [error]);

  return (
    <Card className="p-8 sm:p-10 text-center max-w-lg mx-auto">
      <p className="font-medium text-neutral-900">The office list could not be loaded</p>
      <p className="mt-2 text-sm text-neutral-600 break-words max-w-prose mx-auto">
        {error.message || 'Something went wrong on the way to the database.'} Nothing was changed —
        every account is as it was.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button onClick={() => reset()}>Try again</Button>
        <Link href="/office">
          <Button variant="secondary">Back to the office</Button>
        </Link>
      </div>
      {error.digest && <p className="mt-4 text-xs text-neutral-500">Reference {error.digest}</p>}
    </Card>
  );
}
