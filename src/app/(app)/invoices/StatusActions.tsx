'use client';

import { Button } from '@/components/ui/Button';
import { setInvoiceStatus } from './actions';

export function StatusAction({
  id,
  nextStatus,
  label,
  variant = 'primary',
  confirmMsg,
}: {
  id: string;
  nextStatus: 'SENT' | 'PAID' | 'CANCELLED' | 'DRAFT' | 'OVERDUE';
  label: string;
  variant?: 'primary' | 'secondary' | 'danger';
  confirmMsg?: string;
}) {
  return (
    <form
      action={setInvoiceStatus}
      onSubmit={(e) => {
        if (confirmMsg && !confirm(confirmMsg)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={nextStatus} />
      <Button type="submit" variant={variant} size="md">
        {label}
      </Button>
    </form>
  );
}
