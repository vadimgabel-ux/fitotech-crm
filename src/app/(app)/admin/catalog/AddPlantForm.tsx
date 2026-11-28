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
      <Input name="name" placeholder="Name (e.g. Roquette)" required className="flex-1 min-w-[160px]" />
      <Select name="category" defaultValue="HERB" className="w-40">
        <option value="HERB">Herb</option>
        <option value="MICROGREEN">Microgreen</option>
        <option value="OTHER">Other</option>
      </Select>
      <Button type="submit" size="md" disabled={pending}>
        {pending ? '…' : '+ Add'}
      </Button>
      {error && <div className="text-xs text-red-600 w-full">{error}</div>}
    </form>
  );
}
