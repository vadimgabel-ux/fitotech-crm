'use client';

import { RouteError } from '@/components/RouteError';

export default function HarvestStatsErrorPage({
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
      what="the harvest statistics"
      backHref="/harvest"
      backLabel="Back to harvest"
    />
  );
}
