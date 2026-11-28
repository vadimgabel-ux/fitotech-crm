'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { createPlant } from './actions';

export function AddPlantForm() {
  const [error, action, pending] = useActionState(createPlant, null);
  return (
    <form action={action} className="flex flex-wrap gap-2 items-start">
      <label htmlFor="plant-name" className="sr-only">
        Plant name
      </label>
      <Input id="plant-name" name="name" placeholder="Name (e.g. Roquette)" required className="flex-1 min-w-[160px]" />
      <label htmlFor="plant-category" className="sr-only">
        Category
      </label>
      <Select id="plant-category" name="category" defaultValue="HERB" className="w-40">
        <option value="HERB">Herb</option>
        <option value="MICROGREEN">Microgreen</option>
        <option value="OTHER">Other</option>
      </Select>
      <Button type="submit" size="md" disabled={pending}>
        {pending ? 'Adding…' : 'Add plant'}
      </Button>
      <p aria-live="assertive" className="w-full">
        {error && (
          <span role="alert" className="block text-sm text-red-700 max-w-prose">
            {error}
          </span>
        )}
      </p>
    </form>
  );
}
