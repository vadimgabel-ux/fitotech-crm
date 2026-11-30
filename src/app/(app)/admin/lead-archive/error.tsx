'use client';

import { RouteError } from '@/components/RouteError';

export default function LeadArchiveError({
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
      what="the cold campaign archive"
      backHref="/admin"
      backLabel="Back to Settings"
    />
  );
}
