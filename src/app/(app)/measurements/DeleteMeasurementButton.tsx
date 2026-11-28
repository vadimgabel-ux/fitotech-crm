'use client';

import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { deleteMeasurement } from './actions';

export function DeleteMeasurementButton({ id, what }: { id: string; what?: string }) {
  return (
    <form action={deleteMeasurement}>
      <input type="hidden" name="id" value={id} />
      <ConfirmSubmitButton
        variant="danger"
        title="Delete this measurement?"
        consequence={
          <>
            {what ? (
              <>
                The reading <strong className="font-semibold">{what}</strong> is removed
              </>
            ) : (
              <>This pH and PPM reading is removed</>
            )}{' '}
            from the log. <strong className="font-semibold">This cannot be undone.</strong> Edit it
            instead if a value was mistyped.
          </>
        }
        confirmLabel="Delete reading"
        cancelLabel="Keep the reading"
        pendingLabel="Deleting…"
      >
        Delete
      </ConfirmSubmitButton>
    </form>
  );
}
