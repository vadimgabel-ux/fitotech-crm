'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/Button';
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

  return (
    <div>
      <form
        action={action}
        onSubmit={(e) => {
          if (hasData) {
            alert(
              `${code} has ${harvestCount} harvest record(s) and ${measurementCount} measurement(s). Archive it instead.`,
            );
            e.preventDefault();
            return;
          }
          if (!confirm(`Delete module ${code}? Its shelves will be removed too. This cannot be undone.`)) {
            e.preventDefault();
          }
        }}
      >
        <input type="hidden" name="id" value={id} />
        <Button type="submit" variant="danger" size="md" disabled={pending || hasData}>
          {pending ? 'Deleting…' : 'Delete module'}
        </Button>
      </form>
      {error && <div className="text-xs text-red-600 mt-2">{error}</div>}
      {hasData && (
        <div className="text-xs text-gray-500 mt-2">
          Has data — archive instead (or remove records first).
        </div>
      )}
    </div>
  );
}
