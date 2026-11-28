'use client';

import { RouteError } from '@/components/RouteError';

export default function LeadsIdErrorPage({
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
      what="this lead"
      backHref="/leads"
      backLabel="Back to leads"
    />
  );
}
