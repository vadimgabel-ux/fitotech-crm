'use client';

import { useEffect } from 'react';

// Last resort: a failure in the root layout itself, where the app shell and its
// styles may not have rendered. It carries its own <html>/<body> and no
// imports from the design system, deliberately.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[global]', error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          fontFamily: 'system-ui, sans-serif',
          color: '#111827',
          margin: 0,
          padding: '2rem 1rem',
          textAlign: 'center',
        }}
      >
        <p role="alert" style={{ fontWeight: 600 }}>
          The CRM could not start.
        </p>
        <p style={{ fontSize: '0.875rem', color: '#374151', maxWidth: '36rem', margin: '0.5rem auto' }}>
          Nothing was changed. Try again, and if it keeps failing the server needs a look.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          style={{
            minHeight: 44,
            padding: '0 1.25rem',
            marginTop: '1.5rem',
            borderRadius: 999,
            border: 0,
            background: '#15803d',
            color: '#fff',
            fontSize: 15,
            fontWeight: 600,
          }}
        >
          Try again
        </button>
        {error.digest && (
          <p style={{ marginTop: '1rem', fontSize: '0.75rem', color: '#6b7280' }}>
            Reference {error.digest}
          </p>
        )}
      </body>
    </html>
  );
}
