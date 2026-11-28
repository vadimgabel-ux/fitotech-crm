'use client';

import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { toggleProductActive } from './actions';

export function ToggleProductButton({
  id,
  active,
  name,
}: {
  id: string;
  active: boolean;
  name?: string;
}) {
  const what = name ?? 'this product';
  return (
    <form action={toggleProductActive}>
      <input type="hidden" name="id" value={id} />
      <ConfirmSubmitButton
        variant={active ? 'secondary' : 'primary'}
        confirmVariant="primary"
        title={active ? `Archive ${what}?` : `Restore ${what}?`}
        consequence={
          active ? (
            <>
              <strong className="font-semibold">{what}</strong> stops appearing in the invoice
              builder&apos;s catalogue. Invoices that already use it are untouched, and you can
              restore it at any time.
            </>
          ) : (
            <>
              <strong className="font-semibold">{what}</strong> appears in the invoice
              builder&apos;s catalogue again.
            </>
          )
        }
        confirmLabel={active ? 'Archive product' : 'Restore product'}
        cancelLabel="Keep as is"
        pendingLabel={active ? 'Archiving…' : 'Restoring…'}
      >
        {active ? 'Archive' : 'Restore'}
      </ConfirmSubmitButton>
    </form>
  );
}
