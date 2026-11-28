'use client';

import type { ReactNode } from 'react';
import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { setInvoiceStatus } from './actions';

// A status change on an invoice. Every one of them is a record of money, so the
// submit always has a pending state; the ones that are hard to walk back
// (Cancel) also state the consequence and ask first.
export function StatusAction({
  id,
  nextStatus,
  label,
  pendingLabel,
  variant = 'primary',
  confirmTitle,
  confirmConsequence,
  confirmLabel,
}: {
  id: string;
  nextStatus: 'SENT' | 'PAID' | 'CANCELLED' | 'DRAFT' | 'OVERDUE';
  label: string;
  pendingLabel?: string;
  variant?: 'primary' | 'secondary' | 'danger';
  confirmTitle?: string;
  confirmConsequence?: ReactNode;
  confirmLabel?: string;
}) {
  return (
    <form action={setInvoiceStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={nextStatus} />
      {confirmTitle && confirmConsequence ? (
        <ConfirmSubmitButton
          variant={variant}
          confirmVariant={nextStatus === 'CANCELLED' ? 'danger' : 'primary'}
          title={confirmTitle}
          consequence={confirmConsequence}
          confirmLabel={confirmLabel ?? label}
          cancelLabel="Keep as is"
          pendingLabel={pendingLabel ?? 'Saving…'}
        >
          {label}
        </ConfirmSubmitButton>
      ) : (
        <SubmitButton variant={variant} pendingLabel={pendingLabel ?? 'Saving…'}>
          {label}
        </SubmitButton>
      )}
    </form>
  );
}
