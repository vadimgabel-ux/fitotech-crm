'use client';

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { createOfficeTask, updateOfficeTask } from './actions';

export type TaskFormInitial = {
  id: string;
  title: string;
  notes: string | null;
  dueDate: string;
  dueTime: string;
  dueEndDate: string;
  dueEndTime: string;
  groupId: string | null;
  assigneeId: string | null;
  priority: number;
  pinned: boolean;
  reminderMinutes: number | null;
  isSubtask: boolean;
};

export type GroupOption = { id: string; name: string };
export type UserOption = { id: string; name: string };

/**
 * The person the task is being written for, when the form was opened from
 * their page. `backTo` is where "Add task" returns to — the client or contact
 * he was reading, not the task list he never went to.
 */
export type TaskFormFor = {
  name: string;
  what: string;
  clientId?: string;
  contactId?: string;
  leadId?: string;
  backTo: string;
};

export function TaskForm({
  initial,
  groups,
  users,
  parentId,
  parentTitle,
  cancelHref,
  forPerson,
}: {
  initial?: TaskFormInitial;
  groups: GroupOption[];
  users: UserOption[];
  parentId?: string;
  parentTitle?: string;
  cancelHref: string;
  forPerson?: TaskFormFor;
}) {
  const router = useRouter();
  const action = initial ? updateOfficeTask.bind(null, initial.id) : createOfficeTask;
  const [error, formAction, pending] = useActionState(action, null);

  // Creating "Expo" as a separate step before you can file a task under it is
  // how a task gets abandoned at a stand. The field is here, in this form.
  const [newGroup, setNewGroup] = useState(false);
  const inSubtask = !!parentId || !!initial?.isSubtask;

  return (
    <form action={formAction} className="space-y-4">
      {parentId && <input type="hidden" name="parentId" value={parentId} />}

      {forPerson && (
        <>
          {forPerson.clientId && (
            <input type="hidden" name="clientId" value={forPerson.clientId} />
          )}
          {forPerson.contactId && (
            <input type="hidden" name="contactId" value={forPerson.contactId} />
          )}
          {forPerson.leadId && <input type="hidden" name="leadId" value={forPerson.leadId} />}
          <input type="hidden" name="backTo" value={forPerson.backTo} />
          <p className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800 max-w-prose">
            For <span className="font-semibold">{forPerson.name}</span>. The task is attached to
            them, and saving brings you back to {forPerson.what}.
          </p>
        </>
      )}

      {parentTitle && (
        <p className="rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700 max-w-prose">
          A step under <span className="font-medium text-neutral-900">{parentTitle}</span>. It is
          filed in the same group, and ticking the parent ticks it too.
        </p>
      )}

      <div>
        <Label htmlFor="title">What needs doing</Label>
        <Input
          id="title"
          name="title"
          defaultValue={initial?.title ?? ''}
          required
          maxLength={300}
          autoFocus={!initial}
          autoComplete="off"
          enterKeyHint="done"
          placeholder="Send the price list to Daniel"
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="dueDate">Due date</Label>
          <Input
            id="dueDate"
            name="dueDate"
            type="date"
            defaultValue={initial?.dueDate ?? ''}
            aria-describedby="dueDate-help"
          />
          <p id="dueDate-help" className="mt-1 text-xs text-neutral-500">
            Leave the time empty for a whole day.
          </p>
        </div>
        <div>
          <Label htmlFor="dueTime">Time</Label>
          <Input id="dueTime" name="dueTime" type="time" defaultValue={initial?.dueTime ?? ''} />
        </div>
      </div>

      <details className="rounded-xl border border-neutral-200 p-3" open={!!initial?.dueEndDate}>
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-sm font-medium text-neutral-700">
          Runs over several days
        </summary>
        <div className="mt-3 grid sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="dueEndDate">End date</Label>
            <Input
              id="dueEndDate"
              name="dueEndDate"
              type="date"
              defaultValue={initial?.dueEndDate ?? ''}
            />
          </div>
          <div>
            <Label htmlFor="dueEndTime">End time</Label>
            <Input
              id="dueEndTime"
              name="dueEndTime"
              type="time"
              defaultValue={initial?.dueEndTime ?? ''}
            />
          </div>
        </div>
      </details>

      {!inSubtask && (
        <div>
          <Label htmlFor={newGroup ? 'newGroupName' : 'groupId'}>Group</Label>
          {newGroup ? (
            <>
              <Input
                id="newGroupName"
                name="newGroupName"
                autoFocus
                maxLength={80}
                autoComplete="off"
                placeholder="Expo"
              />
              <button
                type="button"
                onClick={() => setNewGroup(false)}
                className="mt-1.5 inline-flex min-h-11 items-center rounded-lg px-1 text-sm text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                Pick an existing group instead
              </button>
            </>
          ) : (
            <>
              <Select id="groupId" name="groupId" defaultValue={initial?.groupId ?? ''}>
                <option value="">No group</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </Select>
              <button
                type="button"
                onClick={() => setNewGroup(true)}
                className="mt-1.5 inline-flex min-h-11 items-center rounded-lg px-1 text-sm text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                New group
              </button>
            </>
          )}
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="assigneeId">Assigned to</Label>
          <Select id="assigneeId" name="assigneeId" defaultValue={initial?.assigneeId ?? ''}>
            <option value="">Nobody in particular</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="priority">Priority</Label>
          <Select
            id="priority"
            name="priority"
            defaultValue={initial && initial.priority > 0 ? 'high' : 'normal'}
          >
            <option value="normal">Normal</option>
            <option value="high">High</option>
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="notes">Notes</Label>
        <Textarea
          id="notes"
          name="notes"
          rows={4}
          defaultValue={initial?.notes ?? ''}
          placeholder="Anything the next person needs to know."
        />
      </div>

      {/* 44×44 on the box itself, not just on the label around it — a gloved
          thumb aims at the square (ui-guidelines §4). */}
      <label className="flex min-h-11 items-center gap-3 text-sm text-neutral-800">
        <input
          type="checkbox"
          name="pinned"
          defaultChecked={initial?.pinned ?? false}
          className="h-11 w-11 shrink-0 rounded-lg border-neutral-400 text-brand-700 focus-visible:ring-2 focus-visible:ring-brand-500"
        />
        Keep this one at the top of its group
      </label>

      {/* A failed save on a phone must not look like nothing happened (§7). */}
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
          onClick={() => router.push(cancelHref)}
          disabled={pending}
        >
          Cancel
        </Button>
        <Button type="submit" size="lg" className="flex-1" disabled={pending}>
          {pending ? 'Saving…' : initial ? 'Save changes' : parentId ? 'Add step' : 'Add task'}
        </Button>
      </div>
    </form>
  );
}
