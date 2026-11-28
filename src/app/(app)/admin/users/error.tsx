'use client';

import { RouteError } from '@/components/RouteError';

export default function AdminUsersErrorPage({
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
      what="the user list"
    />
  );
}
