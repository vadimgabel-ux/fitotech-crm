'use client';

import { useActionState, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { createHarvest, updateHarvest } from './actions';

type Module = { id: string; code: string; experimental: boolean };
type Shelf = { id: string; moduleId: string; number: number };
type Plant = { id: string; name: string; category: 'HERB' | 'MICROGREEN' | 'OTHER' };

export type HarvestFormInitial = {
  id: string;
  moduleId: string;
  shelfId: string;
  plantTypeId: string;
  weightKg: string;
  harvestedAt: string;
  notes: string | null;
};

export function HarvestForm({
  modules,
  shelves,
  plants,
  today,
  initial,
}: {
  modules: Module[];
  shelves: Shelf[];
  plants: Plant[];
  today: string;
  initial?: HarvestFormInitial;
}) {
  const router = useRouter();
  const action = initial
    ? updateHarvest.bind(null, initial.id)
    : createHarvest;
  const [error, formAction, pending] = useActionState(action, null);
  const [moduleId, setModuleId] = useState(initial?.moduleId ?? modules[0]?.id ?? '');
  const [shelfId, setShelfId] = useState(initial?.shelfId ?? '');

  const shelvesForModule = useMemo(
    () => shelves.filter((s) => s.moduleId === moduleId),
    [shelves, moduleId],
  );

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <Label htmlFor="moduleId">Module</Label>
        <Select
          id="moduleId"
          name="moduleId"
          value={moduleId}
          onChange={(e) => {
            setModuleId(e.target.value);
            setShelfId('');
          }}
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

      <div>
        <Label htmlFor="shelfId">Shelf</Label>
        <Select
          id="shelfId"
          name="shelfId"
          required
          value={shelfId}
          onChange={(e) => setShelfId(e.target.value)}
        >
          <option value="" disabled>
            Select shelf…
          </option>
          {shelvesForModule.map((s) => (
            <option key={s.id} value={s.id}>
              Shelf {s.number}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <Label htmlFor="plantTypeId">Plant</Label>
        <Select id="plantTypeId" name="plantTypeId" required defaultValue={initial?.plantTypeId ?? ''}>
          <option value="" disabled>
            Select plant…
          </option>
          <optgroup label="Herbs">
            {plants
              .filter((p) => p.category === 'HERB')
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </optgroup>
          <optgroup label="Microgreens">
            {plants
              .filter((p) => p.category === 'MICROGREEN')
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </optgroup>
        </Select>
      </div>

      <div>
        <Label htmlFor="weightKg">Weight (kg)</Label>
        <Input
          id="weightKg"
          name="weightKg"
          type="number"
          inputMode="decimal"
          step="0.001"
          min="0.001"
          placeholder="0.250"
          defaultValue={initial?.weightKg}
          required
        />
      </div>

      <div>
        <Label htmlFor="harvestedAt">Date</Label>
        <Input
          id="harvestedAt"
          name="harvestedAt"
          type="date"
          defaultValue={initial?.harvestedAt ?? today}
          required
        />
      </div>

      <div>
        <Label htmlFor="notes">Notes (optional)</Label>
        <Input
          id="notes"
          name="notes"
          type="text"
          placeholder="Anything worth remembering"
          defaultValue={initial?.notes ?? ''}
        />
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
          {pending ? 'Saving…' : initial ? 'Save changes' : 'Save harvest'}
        </Button>
      </div>
    </form>
  );
}
