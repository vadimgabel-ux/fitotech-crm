'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/Button';
import { sendInvoiceEmail } from './actions';

export function SendEmailButton({
  id,
  clientName,
  clientEmail,
  alreadySent,
}: {
  id: string;
  clientName: string;
  clientEmail: string | null;
  alreadySent: boolean;
}) {
  const [error, action, pending] = useActionState(sendInvoiceEmail, null);

  if (!clientEmail) {
    return (
      <Button
        variant="secondary"
        size="md"
        disabled
        title={`${clientName} has no email — add one in Clients.`}
      >
        No email
      </Button>
    );
  }

  return (
    <form
      action={action}
      onSubmit={(e) => {
        const msg = alreadySent
          ? `Re-send invoice to ${clientEmail}?`
          : `Send invoice PDF to ${clientEmail}?`;
        if (!confirm(msg)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="primary" size="md" disabled={pending}>
        {pending ? 'Sending…' : alreadySent ? 'Re-send email' : 'Send by email'}
      </Button>
      {error && <div className="mt-1 text-xs text-red-600">{error}</div>}
    </form>
  );
}
