'use client';

import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { deleteHarvest } from './actions';

export function DeleteButton({
  id,
  what,
}: {
  id: string;
  /** e.g. "1.250 kg of Radis Green from 28 Nov 2026" */
  what?: string;
}) {
  return (
    <form action={deleteHarvest}>
      <input type="hidden" name="id" value={id} />
      <ConfirmSubmitButton
        variant="danger"
        title="Delete this harvest record?"
        consequence={
          <>
            {what ? (
              <>
                The record of <strong className="font-semibold">{what}</strong> is removed
              </>
            ) : (
              <>This harvest record is removed</>
            )}{' '}
            from the log, and the weight stops counting towards the harvest statistics.{' '}
            <strong className="font-semibold">This cannot be undone.</strong> Edit the record instead
            if the weight was simply wrong.
          </>
        }
        confirmLabel="Delete record"
        cancelLabel="Keep the record"
        pendingLabel="Deleting…"
      >
        Delete
      </ConfirmSubmitButton>
    </form>
  );
}
