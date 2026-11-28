'use client';

import { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import type { PlantCategory } from '@prisma/client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { updatePlant } from '../../../actions';

export function PlantEditForm({
  id,
  name,
  category,
}: {
  id: string;
  name: string;
  category: PlantCategory;
}) {
  const router = useRouter();
  const [error, action, pending] = useActionState(updatePlant.bind(null, id), null);

  return (
    <form action={action} className="space-y-4">
      <div>
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" defaultValue={name} required />
      </div>
      <div>
        <Label htmlFor="category">Category</Label>
        <Select id="category" name="category" defaultValue={category}>
          <option value="HERB">Herb</option>
          <option value="MICROGREEN">Microgreen</option>
          <option value="OTHER">Other</option>
        </Select>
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
        <Button type="button" variant="secondary" size="lg" onClick={() => router.back()} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" size="lg" className="flex-1" disabled={pending}>
          {pending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  );
}
