'use client';

import { Button } from '@/components/ui/Button';
import { toggleProductActive } from './actions';

export function ToggleProductButton({ id, active }: { id: string; active: boolean }) {
  return (
    <form
      action={toggleProductActive}
      onSubmit={(e) => {
        const msg = active
          ? 'Archive this product? It will no longer appear in the invoice builder.'
          : 'Restore this product?';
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
