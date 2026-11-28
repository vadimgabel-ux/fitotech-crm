'use client';

import { Button } from '@/components/ui/Button';
import { deleteMeasurement } from './actions';

export function DeleteMeasurementButton({ id }: { id: string }) {
  return (
    <form
      action={deleteMeasurement}
      onSubmit={(e) => {
        if (!confirm('Delete this measurement?')) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="danger" size="md">
        Delete
      </Button>
    </form>
  );
}
