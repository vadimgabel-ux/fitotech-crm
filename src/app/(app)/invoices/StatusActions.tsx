'use client';

import { useId, type ReactNode } from 'react';
import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { cancelInvoice, markInvoicePaid, markInvoiceUnpaid, restoreInvoice } from './actions';

// Payment and cancellation. Every submit has a pending state; the ones that
// throw something away (the payment date, the invoice's live status) say so and
// ask first (ui-guidelines §6, §8).

// One tap, stamped today — the row in the invoice list. The date can be
// corrected on the invoice itself.
export function QuickPaidButton({ id, number }: { id: string; number: string }) {
  return (
    <form action={markInvoicePaid}>
      <input type="hidden" name="id" value={id} />
      <SubmitButton variant="secondary" pendingLabel="Marking…" announce={false}>
        <span aria-hidden>Mark paid</span>
        <span className="sr-only">Mark {number} as paid today</span>
      </SubmitButton>
    </form>
  );
}

// "Paid on [date]  [Mark as paid]". The same form marks an unpaid invoice paid
// and moves the date of one that already is.
export function PaidOnForm({
  id,
  today,
  paidOn,
}: {
  id: string;
  today: string;
  paidOn?: string;
}) {
  const inputId = useId();
  const paid = !!paidOn;
  return (
    <form action={markInvoicePaid} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="id" value={id} />
      <div>
        <Label htmlFor={inputId}>{paid ? 'Date paid' : 'Paid on'}</Label>
        <Input
          id={inputId}
          type="date"
          name="paidOn"
          required
          max={today}
          defaultValue={paidOn ?? today}
          className="w-auto min-w-44"
        />
      </div>
      <SubmitButton
        variant={paid ? 'secondary' : 'primary'}
        pendingLabel={paid ? 'Saving…' : 'Marking paid…'}
      >
        {paid ? 'Change date' : 'Mark as paid'}
      </SubmitButton>
    </form>
  );
}

function IdForm({
  id,
  action,
  children,
}: {
  id: string;
  action: (formData: FormData) => Promise<void>;
  children: ReactNode;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      {children}
    </form>
  );
}

export function NotPaidAfterAllButton({
  id,
  number,
  paidOnLabel,
}: {
  id: string;
  number: string;
  paidOnLabel: string;
}) {
  return (
    <IdForm id={id} action={markInvoiceUnpaid}>
      <ConfirmSubmitButton
        variant="secondary"
        confirmVariant="primary"
        title={`Mark ${number} as not paid?`}
        consequence={
          <>
            Invoice <strong className="font-semibold">{number}</strong> goes back to unpaid and
            the payment date,{' '}
            <strong className="font-semibold tabular-nums">{paidOnLabel}</strong>, is cleared.
            You can mark it paid again at any time.
          </>
        }
        confirmLabel="Mark as not paid"
        cancelLabel="Keep it paid"
        pendingLabel="Saving…"
      >
        Not paid after all
      </ConfirmSubmitButton>
    </IdForm>
  );
}

export function CancelInvoiceButton({
  id,
  number,
  totalLabel,
}: {
  id: string;
  number: string;
  totalLabel: string;
}) {
  return (
    <IdForm id={id} action={cancelInvoice}>
      <ConfirmSubmitButton
        variant="secondary"
        confirmVariant="danger"
        title={`Cancel invoice ${number}?`}
        consequence={
          <>
            Invoice <strong className="font-semibold">{number}</strong> for{' '}
            <strong className="font-semibold tabular-nums">{totalLabel}</strong> stays in the
            records, marked <strong className="font-semibold">Cancelled</strong>, and no longer
            counts as owed. Its number is not reused. It does not refund anything and does not
            e-mail the client. You can restore it.
          </>
        }
        confirmLabel="Cancel invoice"
        cancelLabel="Keep as is"
        pendingLabel="Cancelling…"
      >
        Cancel invoice
      </ConfirmSubmitButton>
    </IdForm>
  );
}

export function RestoreInvoiceButton({ id }: { id: string }) {
  return (
    <IdForm id={id} action={restoreInvoice}>
      <SubmitButton variant="secondary" pendingLabel="Restoring…">
        Restore invoice
      </SubmitButton>
    </IdForm>
  );
}
