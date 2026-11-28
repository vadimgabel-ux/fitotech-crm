'use client';

import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { togglePlantActive, toggleModuleActive } from './actions';

// Archive/restore used to be bare 12 px lowercase text links whose only
// explanation was a title tooltip — a mutating action that is invisible on
// touch and unexplained on a phone. Now a 44 px control with a word on it and
// a confirmation that says what changes. (§4, §8)
function Toggle({
  action,
  id,
  active,
  what,
  name,
}: {
  action: (formData: FormData) => void | Promise<void>;
  id: string;
  active: boolean;
  what: 'plant type' | 'module';
  name?: string;
}) {
  const label = name ?? `this ${what}`;
  return (
    <form action={action} className="inline-block">
      <input type="hidden" name="id" value={id} />
      <ConfirmSubmitButton
        variant="secondary"
        size="sm"
        confirmVariant="primary"
        className="min-h-11"
        title={active ? `Archive ${label}?` : `Restore ${label}?`}
        consequence={
          active ? (
            <>
              <strong className="font-semibold">{label}</strong> stops being offered in new forms.
              Existing records keep it, and you can restore it at any time.
            </>
          ) : (
            <>
              <strong className="font-semibold">{label}</strong> is offered in new forms again.
            </>
          )
        }
        confirmLabel={active ? 'Archive' : 'Restore'}
        cancelLabel="Keep as is"
        pendingLabel={active ? 'Archiving…' : 'Restoring…'}
      >
        {active ? 'Archive' : 'Restore'}
      </ConfirmSubmitButton>
    </form>
  );
}

export function PlantToggle({ id, active, name }: { id: string; active: boolean; name?: string }) {
  return <Toggle action={togglePlantActive} id={id} active={active} what="plant type" name={name} />;
}

export function ModuleToggle({ id, active, name }: { id: string; active: boolean; name?: string }) {
  return <Toggle action={toggleModuleActive} id={id} active={active} what="module" name={name} />;
}
