'use client';

import { Button } from '@/components/ui/Button';
import { cloneInvoice } from './actions';

export function CloneInvoiceButton({ id, number }: { id: string; number: string }) {
  return (
    <form
      action={cloneInvoice}
      onSubmit={(e) => {
        if (!confirm(`Create a new draft from ${number}?`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="secondary" size="md">
        Duplicate
      </Button>
    </form>
  );
}
