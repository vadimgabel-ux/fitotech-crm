'use client';

import { RouteError } from '@/components/RouteError';

export default function MarketingTodayErrorPage({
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
      what="today's outreach"
      backHref="/marketing"
      backLabel="Back to the agenda"
    />
  );
}
