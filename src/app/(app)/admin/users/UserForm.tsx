'use client';

import { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import type { Role } from '@prisma/client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { createUser, updateUser } from './actions';

type Initial = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

export function UserForm({ initial }: { initial?: Initial }) {
  const router = useRouter();
  const action = initial ? updateUser.bind(null, initial.id) : createUser;
  const [error, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" defaultValue={initial?.name ?? ''} required />
      </div>
      <div>
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          defaultValue={initial?.email ?? ''}
          required
        />
      </div>
      <div>
        <Label htmlFor="role">Role</Label>
        <Select id="role" name="role" defaultValue={initial?.role ?? 'MANAGER'}>
          <option value="MANAGER">Manager</option>
          <option value="ADMIN">Admin</option>
        </Select>
      </div>
      <div>
        <Label htmlFor="password">{initial ? 'New password (leave blank to keep)' : 'Password'}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          minLength={8}
          autoComplete="new-password"
          required={!initial}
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
          {pending ? 'Saving…' : initial ? 'Save' : 'Create user'}
        </Button>
      </div>
    </form>
  );
}
