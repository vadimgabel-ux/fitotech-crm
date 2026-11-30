'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { sendInvoiceEmail } from './actions';

export function SendEmailButton({
  id,
  clientName,
  clientEmail,
  alreadySent,
  number,
  primary = true,
}: {
  id: string;
  clientName: string;
  clientEmail: string | null;
  alreadySent: boolean;
  number?: string;
  primary?: boolean;
}) {
  const [error, action, pending] = useActionState(sendInvoiceEmail, null);

  if (!clientEmail) {
    // A thing that cannot be done is disabled with the reason in text beside
    // it, not hidden in a title tooltip no phone ever shows. (§8)
    return (
      <div>
        <Button variant="secondary" size="md" disabled>
          Send by email
        </Button>
        <p className="mt-1 text-xs text-gray-600 max-w-prose">
          {clientName} has no email yet — add one on the client page.
        </p>
      </div>
    );
  }

  return (
    <div>
      <form action={action}>
        <input type="hidden" name="id" value={id} />
        <ConfirmSubmitButton
          variant={primary ? 'primary' : 'secondary'}
          confirmVariant="primary"
          disabled={pending}
          title={alreadySent ? 'Send this invoice again?' : 'Send this invoice by email?'}
          consequence={
            <>
              {alreadySent ? 'A second copy of the' : 'The'} invoice{' '}
              {number ? <strong className="font-semibold">{number}</strong> : 'PDF'} goes to{' '}
              <strong className="font-semibold">{clientEmail}</strong> as soon as you confirm. An
              e-mail cannot be unsent.
            </>
          }
          confirmLabel={alreadySent ? 'Send it again' : 'Send invoice'}
          cancelLabel="Not yet"
          pendingLabel="Sending…"
        >
          {alreadySent ? 'Re-send email' : 'Send by email'}
        </ConfirmSubmitButton>
      </form>
      <p aria-live="assertive">
        {error && (
          <span role="alert" className="mt-1 block text-sm text-red-700 max-w-prose">
            {error}
          </span>
        )}
      </p>
    </div>
  );
}
