'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { createModule } from './actions';

export function AddModuleForm() {
  const [error, action, pending] = useActionState(createModule, null);
  return (
    <form action={action} className="flex flex-wrap gap-2 items-start">
      <label htmlFor="module-code" className="sr-only">
        Module code
      </label>
      <Input
        id="module-code"
        name="code"
        placeholder="Code (e.g. M28 or E03)"
        required
        autoCapitalize="characters"
        className="flex-1 min-w-[140px]"
      />
      <label htmlFor="module-shelves" className="sr-only">
        Number of shelves
      </label>
      <Input
        id="module-shelves"
        name="shelves"
        type="number"
        min="1"
        max="20"
        defaultValue={6}
        inputMode="numeric"
        step="1"
        className="w-24 tabular-nums"
      />
      <label className="inline-flex items-center gap-1.5 text-sm text-gray-700 h-11 px-3">
        <input
          type="checkbox"
          name="experimental"
          className="h-5 w-5 rounded border-neutral-300 text-brand-700 focus-visible:ring-2 focus-visible:ring-brand-500"
        />
        Experimental
      </label>
      <Button type="submit" size="md" disabled={pending}>
        {pending ? 'Adding…' : 'Add module'}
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
