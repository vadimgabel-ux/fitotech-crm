'use client';

import { Button } from '@/components/ui/Button';
import { toggleUserActive } from './actions';

export function ToggleActiveButton({ id, active }: { id: string; active: boolean }) {
  return (
    <form
      action={toggleUserActive}
      onSubmit={(e) => {
        const msg = active
          ? 'Deactivate this user? They will no longer be able to sign in.'
          : 'Reactivate this user?';
        if (!confirm(msg)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant={active ? 'secondary' : 'primary'} size="md">
        {active ? 'Deactivate' : 'Activate'}
      </Button>
    </form>
  );
}
