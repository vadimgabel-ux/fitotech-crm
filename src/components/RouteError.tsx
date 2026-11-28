'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

// The body of every segment's error.tsx: what failed, that the data is safe,
// and a retry wired to reset(). Before this, any throw from a server component
// — the cartridges hub calls the external M60 API, so an offline device was
// enough — produced Next's default error screen with no way back and no
// statement of whether the user's last note had been saved.
// (ui-guidelines §7)
export function RouteError({
  error,
  reset,
  what,
  backHref,
  backLabel,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  /** e.g. "the cartridges hub" — used in the sentence "… could not be loaded." */
  what: string;
  backHref?: string;
  backLabel?: string;
}) {
  useEffect(() => {
    console.error(`[${what}]`, error);
  }, [error, what]);

  return (
    <Card className="p-8 sm:p-10 text-center max-w-lg mx-auto">
      <p aria-live="assertive" role="alert" className="font-medium text-neutral-900">
        {what.charAt(0).toUpperCase() + what.slice(1)} could not be loaded.
      </p>
      <p className="mt-2 text-sm text-neutral-700 max-w-prose mx-auto">
        Nothing was changed and nothing was lost — this is a read that failed. Try again, and if it
        keeps failing the device or the database may be unreachable.
      </p>
      {error.message && (
        <p className="mt-2 text-sm text-neutral-600 break-words max-w-prose mx-auto">
          {error.message}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-2 justify-center">
        <Button onClick={() => reset()}>Try again</Button>
        {backHref && (
          <Link href={backHref}>
            <Button variant="secondary">{backLabel ?? 'Go back'}</Button>
          </Link>
        )}
      </div>
      {error.digest && (
        <p className="mt-4 text-xs text-neutral-500">Reference {error.digest}</p>
      )}
    </Card>
  );
}
