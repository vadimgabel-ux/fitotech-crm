'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { deleteModule } from '../../../actions';

export function DeleteModuleButton({
  id,
  code,
  harvestCount,
  measurementCount,
}: {
  id: string;
  code: string;
  harvestCount: number;
  measurementCount: number;
}) {
  const [error, action, pending] = useActionState(deleteModule, null);
  const hasData = harvestCount > 0 || measurementCount > 0;

  // A delete that cannot be performed is rendered disabled with the reason in
  // text next to it — not as an alert() the moment the user taps it. (§8)
  if (hasData) {
    return (
      <div>
        <Button variant="danger" size="md" disabled>
          Delete module
        </Button>
        <p className="mt-2 text-sm text-gray-700 max-w-prose">
          {code} has <span className="font-semibold tabular-nums">{harvestCount}</span> harvest
          records and <span className="font-semibold tabular-nums">{measurementCount}</span>{' '}
          measurements, so it cannot be deleted. Archive it instead to take it out of the lists and
          keep the history.
        </p>
      </div>
    );
  }

  return (
    <div>
      <form action={action}>
        <input type="hidden" name="id" value={id} />
        <ConfirmSubmitButton
          variant="danger"
          disabled={pending}
          title={`Delete module ${code}?`}
          consequence={
            <>
              This deletes module <strong className="font-semibold">{code}</strong> and all of its
              shelves. <strong className="font-semibold">This cannot be undone.</strong> Archive it
              instead to take it out of the lists and keep it on record.
            </>
          }
          confirmLabel="Delete module"
          cancelLabel="Keep the module"
          pendingLabel="Deleting…"
        >
          Delete module
        </ConfirmSubmitButton>
      </form>
      <p aria-live="assertive">
        {error && (
          <span role="alert" className="mt-2 block text-sm text-red-700 max-w-prose">
            {error}
          </span>
        )}
      </p>
    </div>
  );
}
