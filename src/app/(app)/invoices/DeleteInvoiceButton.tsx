'use client';

import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { deleteInvoice } from './actions';

export function DeleteInvoiceButton({ id, number }: { id: string; number: string }) {
  return (
    <form action={deleteInvoice}>
      <input type="hidden" name="id" value={id} />
      <ConfirmSubmitButton
        variant="danger"
        title={`Delete invoice ${number}?`}
        consequence={
          <>
            This removes invoice <strong className="font-semibold">{number}</strong> completely, with
            all of its line items, and the sequence number is not reused.{' '}
            <strong className="font-semibold">This cannot be undone.</strong> Set it to Cancelled
            instead to keep the record.
          </>
        }
        confirmLabel="Delete invoice"
        cancelLabel="Keep the invoice"
        pendingLabel="Deleting…"
      >
        Delete
      </ConfirmSubmitButton>
    </form>
  );
}
