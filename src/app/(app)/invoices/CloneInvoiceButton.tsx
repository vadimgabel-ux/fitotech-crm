'use client';

import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { cloneInvoice } from './actions';

export function CloneInvoiceButton({ id, number }: { id: string; number: string }) {
  return (
    <form action={cloneInvoice}>
      <input type="hidden" name="id" value={id} />
      <ConfirmSubmitButton
        variant="secondary"
        confirmVariant="primary"
        title={`Duplicate ${number}?`}
        consequence={
          <>
            A new, unpaid invoice dated today is created with the same client and line items as{' '}
            <strong className="font-semibold">{number}</strong>. It takes the next number in the
            sequence.
          </>
        }
        confirmLabel="Create the copy"
        cancelLabel="Not now"
        pendingLabel="Duplicating…"
      >
        Duplicate
      </ConfirmSubmitButton>
    </form>
  );
}
