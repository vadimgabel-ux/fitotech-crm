'use client';

import { RouteError } from '@/components/RouteError';

export default function MarketingCalendarErrorPage({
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
      what="the outreach calendar"
      backHref="/marketing"
      backLabel="Back to the agenda"
    />
  );
}
