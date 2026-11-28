'use client';

import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { toggleUserActive } from './actions';

export function ToggleActiveButton({
  id,
  active,
  name,
}: {
  id: string;
  active: boolean;
  name?: string;
}) {
  const who = name ?? 'this user';
  return (
    <form action={toggleUserActive}>
      <input type="hidden" name="id" value={id} />
      <ConfirmSubmitButton
        variant={active ? 'secondary' : 'primary'}
        confirmVariant={active ? 'danger' : 'primary'}
        title={active ? `Deactivate ${who}?` : `Reactivate ${who}?`}
        consequence={
          active ? (
            <>
              <strong className="font-semibold">{who}</strong> can no longer sign in to the CRM, and
              any session they have open stops working on its next request. Their records stay in
              place and you can reactivate them at any time.
            </>
          ) : (
            <>
              <strong className="font-semibold">{who}</strong> can sign in again with their existing
              password.
            </>
          )
        }
        confirmLabel={active ? 'Deactivate user' : 'Reactivate user'}
        cancelLabel="Keep as is"
        pendingLabel={active ? 'Deactivating…' : 'Reactivating…'}
      >
        {active ? 'Deactivate' : 'Activate'}
      </ConfirmSubmitButton>
    </form>
  );
}
