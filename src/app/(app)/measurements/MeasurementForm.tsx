'use client';

import { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { createMeasurement, updateMeasurement } from './actions';

type Module = { id: string; code: string; experimental: boolean };

export type MeasurementInitial = {
  id: string;
  moduleId: string;
  ph: string;
  ppm: string;
  measuredAt: string;
  notes: string;
};

export function MeasurementForm({
  modules,
  nowLocal,
  initial,
}: {
  modules: Module[];
  nowLocal: string;
  initial?: MeasurementInitial;
}) {
  const router = useRouter();
  const action = initial ? updateMeasurement.bind(null, initial.id) : createMeasurement;
  const [error, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <Label htmlFor="moduleId">Module</Label>
        <Select
          id="moduleId"
          name="moduleId"
          defaultValue={initial?.moduleId ?? modules[0]?.id ?? ''}
          required
        >
          <optgroup label="Main">
            {modules
              .filter((m) => !m.experimental)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.code}
                </option>
              ))}
          </optgroup>
          <optgroup label="Experimental">
            {modules
              .filter((m) => m.experimental)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.code}
                </option>
              ))}
          </optgroup>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="ph">PH</Label>
          <Input
            id="ph"
            name="ph"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            max="14"
            placeholder="6.20"
            defaultValue={initial?.ph}
          />
        </div>
        <div>
          <Label htmlFor="ppm">PPM</Label>
          <Input
            id="ppm"
            name="ppm"
            type="number"
            inputMode="numeric"
            step="1"
            min="0"
            placeholder="1200"
            defaultValue={initial?.ppm}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="measuredAt">When</Label>
        <Input
          id="measuredAt"
          name="measuredAt"
          type="datetime-local"
          defaultValue={initial?.measuredAt ?? nowLocal}
          required
        />
      </div>

      <div>
        <Label htmlFor="notes">Notes (optional)</Label>
        <Input id="notes" name="notes" placeholder="Anything worth remembering" defaultValue={initial?.notes ?? ''} />
      </div>

      {/* A failed save on a phone used to look like nothing had happened, which
          is how a retype or a second tap happens. The message is a live region
          above the submit button now. (ui-guidelines §7, M7) */}
      <div aria-live="assertive">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 max-w-prose"
          >
            {error}
          </div>
        )}
      </div>

      <div className="flex gap-2 pt-2">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={() => router.back()}
          disabled={pending}
        >
          Cancel
        </Button>
        <Button type="submit" size="lg" className="flex-1" disabled={pending}>
          {pending ? 'Saving…' : initial ? 'Save changes' : 'Save measurement'}
        </Button>
      </div>
    </form>
  );
}
