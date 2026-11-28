'use client';

import { Button } from '@/components/ui/Button';
import { deleteHarvest } from './actions';

export function DeleteButton({ id }: { id: string }) {
  return (
    <form
      action={deleteHarvest}
      onSubmit={(e) => {
        if (!confirm('Delete this harvest record?')) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="danger" size="md">
        Delete
      </Button>
    </form>
  );
}
