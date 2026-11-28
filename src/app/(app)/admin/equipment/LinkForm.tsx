'use client';

import { useActionState } from 'react';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { linkEquipmentClient } from './actions';

export type CrmOption = { id: string; name: string };

// One row of the link screen: an equipment-server client, and the CRM client
// it is.
//
// A `<select>` rather than a search box because there are four equipment
// clients and fifty CRM clients — a list a person can read beats a box a
// person has to guess the spelling into, and on a phone the native picker
// is better than anything we would build.
//
// The name field only appears for an equipment client that has none. One of
// the four does not, and asking the operator to recognise "unnamed" twice is
// how the wrong cabinets end up on the wrong client.
export function LinkForm({
  equipmentClientId,
  currentCrmClientId,
  currentCompany,
  options,
}: {
  equipmentClientId: number;
  currentCrmClientId: string | null;
  currentCompany: string | null;
  options: CrmOption[];
}) {
  const [state, formAction] = useActionState(linkEquipmentClient, null);
  const selectId = `crm-client-${equipmentClientId}`;
  const companyId = `company-${equipmentClientId}`;
  const needsName = !currentCompany;

  return (
    <form action={formAction} className="mt-3 space-y-4">
      <input type="hidden" name="equipmentClientId" value={equipmentClientId} />

      {needsName && (
        <div>
          <Label htmlFor={companyId}>Name on the equipment server</Label>
          <Input
            id={companyId}
            name="company"
            placeholder="IMMOGARAGE S.A."
            maxLength={120}
            autoComplete="organization"
          />
          <p className="mt-1.5 max-w-prose text-sm text-neutral-600">
            This client has no name over there, which is why it reads as unnamed in the module
            list. Typing one here writes it to the equipment server as well as linking the two
            records.
          </p>
        </div>
      )}

      <div>
        <Label htmlFor={selectId}>CRM client</Label>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <Select
            id={selectId}
            name="crmClientId"
            defaultValue={currentCrmClientId ?? ''}
            className="sm:flex-1"
          >
            <option value="">Not linked</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </Select>
          <SubmitButton pendingLabel="Saving…" variant="secondary" className="w-full sm:w-auto">
            Save link
          </SubmitButton>
        </div>
      </div>

      {/* Both outcomes are announced, and both stay on screen until the next
          save — a marker that fades is not a state (ui-guidelines §7). */}
      <div aria-live="polite">
        {state && !state.ok && (
          <p
            role="alert"
            aria-live="assertive"
            className="max-w-prose rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
          >
            {state.message}
          </p>
        )}
        {state?.ok && <p className="text-sm font-medium text-brand-700">{state.message}</p>}
      </div>
    </form>
  );
}
