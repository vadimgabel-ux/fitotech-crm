'use client';

import { RouteError } from '@/components/RouteError';

export default function InvoicesIdErrorPage({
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
      what="this invoice"
      backHref="/invoices"
      backLabel="Back to invoices"
    />
  );
}
