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
