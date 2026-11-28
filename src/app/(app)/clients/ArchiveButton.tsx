'use client';

import { Button } from '@/components/ui/Button';
import { toggleClientActive } from './actions';

export function ArchiveButton({ id, active }: { id: string; active: boolean }) {
  return (
    <form
      action={toggleClientActive}
      onSubmit={(e) => {
        const msg = active
          ? 'Archive this client? They will be hidden from the active list.'
          : 'Restore this client to the active list?';
        if (!confirm(msg)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant={active ? 'secondary' : 'primary'} size="md">
        {active ? 'Archive' : 'Restore'}
      </Button>
    </form>
  );
}
