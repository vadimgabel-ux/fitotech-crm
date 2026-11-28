'use client';

import { RouteError } from '@/components/RouteError';

export default function AdminProductsErrorPage({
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
      what="the product catalogue"
    />
  );
}
