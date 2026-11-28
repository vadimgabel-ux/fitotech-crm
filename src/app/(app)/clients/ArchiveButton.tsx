'use client';

import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { toggleClientActive } from './actions';

export function ArchiveButton({
  id,
  active,
  name,
  invoiceCount = 0,
}: {
  id: string;
  active: boolean;
  name?: string;
  invoiceCount?: number;
}) {
  const who = name ?? 'this client';
  return (
    <form action={toggleClientActive}>
      <input type="hidden" name="id" value={id} />
      <ConfirmSubmitButton
        variant={active ? 'secondary' : 'primary'}
        confirmVariant="primary"
        title={active ? `Archive ${who}?` : `Restore ${who}?`}
        consequence={
          active ? (
            <>
              <strong className="font-semibold">{who}</strong> is hidden from the active client list
              and from the invoice builder.
              {invoiceCount > 0 && (
                <>
                  {' '}
                  Their{' '}
                  <strong className="font-semibold tabular-nums">{invoiceCount}</strong> invoices stay
                  exactly as they are.
                </>
              )}{' '}
              You can restore them at any time.
            </>
          ) : (
            <>
              <strong className="font-semibold">{who}</strong> appears in the active list and in the
              invoice builder again.
            </>
          )
        }
        confirmLabel={active ? 'Archive client' : 'Restore client'}
        cancelLabel="Keep as is"
        pendingLabel={active ? 'Archiving…' : 'Restoring…'}
      >
        {active ? 'Archive' : 'Restore'}
      </ConfirmSubmitButton>
    </form>
  );
}
