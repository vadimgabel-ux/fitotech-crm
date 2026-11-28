'use client';

import { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { updateModule } from '../../../actions';

export function ModuleEditForm({
  id,
  code,
  experimental,
}: {
  id: string;
  code: string;
  experimental: boolean;
}) {
  const router = useRouter();
  const [error, action, pending] = useActionState(updateModule.bind(null, id), null);

  return (
    <form action={action} className="space-y-4">
      <div>
        <Label htmlFor="code">Code</Label>
        <Input id="code" name="code" defaultValue={code} autoCapitalize="characters" required />
      </div>
      <label className="inline-flex items-center gap-2 text-sm text-gray-700">
        <input
          type="checkbox"
          name="experimental"
          defaultChecked={experimental}
          className="rounded"
        />
        Experimental module
      </label>

      {error && <div className="text-sm text-red-600">{error}</div>}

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
