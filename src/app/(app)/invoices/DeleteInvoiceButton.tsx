'use client';

import { Button } from '@/components/ui/Button';
import { deleteInvoice } from './actions';

export function DeleteInvoiceButton({ id, number }: { id: string; number: string }) {
  return (
    <form
      action={deleteInvoice}
      onSubmit={(e) => {
        const msg = `Delete invoice ${number}? This removes it completely — the sequence number will NOT be reused. You can also use "Cancelled" status to keep the record.`;
        if (!confirm(msg)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="danger" size="md">
        Delete
      </Button>
    </form>
  );
}
