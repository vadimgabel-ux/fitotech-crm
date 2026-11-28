'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { linkContactToTask } from './actions';

export type LinkableContact = { id: string; name: string; company: string | null };

// Opening the picker is a deliberate tap: the task page is mostly read, and a
// select with 200 names in it does not belong above the notes.
export function LinkContactPanel({
  taskId,
  contacts,
  total,
}: {
  taskId: string;
  contacts: LinkableContact[];
  total: number;
}) {
  const [open, setOpen] = useState(false);

  if (contacts.length === 0) {
    return (
      <p className="mt-3 text-sm text-neutral-500">
        Everybody in the contact book is already on this task.
      </p>
    );
  }

  if (!open) {
    return (
      <Button variant="secondary" size="md" className="mt-4" onClick={() => setOpen(true)}>
        Link a contact
      </Button>
    );
  }

  return (
    <form
      action={linkContactToTask}
      className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-3"
    >
      <input type="hidden" name="taskId" value={taskId} />
      <div>
        <Label htmlFor="contactId">Contact</Label>
        <Select id="contactId" name="contactId" required defaultValue="" autoFocus>
          <option value="" disabled>
            Pick somebody
          </option>
          {contacts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.company ? ` — ${c.company}` : ''}
            </option>
          ))}
        </Select>
        {total >= 200 && (
          <p className="mt-1 text-xs text-neutral-500">
            The first 200 by name are listed. Open the contact and link the task from there if the
            person is not here.
          </p>
        )}
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <SubmitButton pendingLabel="Linking…" className="w-full sm:w-auto">
          Link contact
        </SubmitButton>
        <Button
          type="button"
          variant="secondary"
          onClick={() => setOpen(false)}
          className="w-full sm:w-auto"
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
