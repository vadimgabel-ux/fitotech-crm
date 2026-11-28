'use client';

import { RouteError } from '@/components/RouteError';

export default function AdminCartridgesErrorPage({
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
      what="cartridge admin"
      backHref="/cartridges"
      backLabel="Back to cartridges"
    />
  );
}
