'use client';

import { RouteError } from '@/components/RouteError';

export default function AdminCartridgesBatchIdErrorPage({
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
      what="this batch"
      backHref="/cartridges?view=inventory"
      backLabel="Back to inventory"
    />
  );
}
