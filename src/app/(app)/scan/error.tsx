'use client';

import { RouteError } from '@/components/RouteError';

export default function ScanError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteError
      error={error}
      reset={reset}
      what="the card scanner"
      backHref="/contacts"
      backLabel="Back to contacts"
    />
  );
}
