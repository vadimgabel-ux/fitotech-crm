'use client';

// Choosing which modules belong to this client.
//
// The panel above (ClientDevices) is a report: what they have and what is
// growing in it. This one is the decision: give them a module, or take one
// back. They are separate cards because one is read every day and the other
// is used a handful of times in a client's life.
//
// A module that already belongs to somebody else is still offered — modules
// do change hands — but the option says whose it is, and the browser asks
// before it is moved. Taking a module from a paying client by a slip of the
// thumb is the one mistake this card can make.

import { useActionState, useState } from 'react';
import { Card, CardBody } from '@/components/ui/Card';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { SubmitButton } from '@/components/ui/SubmitButton';
import type { AssignableDevice } from '@/lib/devices';
import { assignDevice, unassignDevice } from './deviceActions';

export function AssignDevices({
  clientId,
  clientName,
  devices,
}: {
  clientId: string;
  clientName: string;
  devices: AssignableDevice[];
}) {
  const [assignState, assignAction] = useActionState(assignDevice, null);
  const [unassignState, unassignAction] = useActionState(unassignDevice, null);
  const [picked, setPicked] = useState('');

  const mine = devices.filter((d) => d.client?.crm_client_id === clientId);
  const others = devices.filter((d) => d.client?.crm_client_id !== clientId);
  const free = others.filter((d) => !d.client);
  const taken = others.filter((d) => d.client);
  const pickedDevice = others.find((d) => String(d.id) === picked);

  const state = assignState ?? unassignState;

  return (
    <Card className="mt-4">
      <CardBody>
        <div className="font-display font-semibold mb-1">Assign equipment</div>
        <p className="max-w-prose text-sm text-neutral-600">
          Choose the module this client received. It will appear in their app, and cartridges
          bought from its QR page will be recorded for them.
        </p>

        {mine.length > 0 && (
          <ul className="mt-4 divide-y divide-neutral-200 rounded-xl border border-neutral-200">
            {mine.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="font-medium text-neutral-900 truncate">{d.name}</div>
                  <div className="text-xs text-neutral-500 truncate">
                    {[modelLabel(d.model), d.location, d.online ? 'online' : 'offline']
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </div>
                <form
                  action={unassignAction}
                  onSubmit={(e) => {
                    if (!window.confirm(`Take ${d.name} away from ${clientName}? It will belong to nobody until it is assigned again.`)) {
                      e.preventDefault();
                    }
                  }}
                >
                  <input type="hidden" name="clientId" value={clientId} />
                  <input type="hidden" name="deviceId" value={d.id} />
                  <input type="hidden" name="deviceName" value={d.name} />
                  <SubmitButton pendingLabel="Removing…" variant="ghost">
                    Remove
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}

        <form
          action={assignAction}
          className="mt-4"
          onSubmit={(e) => {
            if (
              pickedDevice?.client &&
              !window.confirm(
                `${pickedDevice.name} currently belongs to ${ownerLabel(pickedDevice)}. Move it to ${clientName}?`,
              )
            ) {
              e.preventDefault();
            }
          }}
        >
          <input type="hidden" name="clientId" value={clientId} />
          <input type="hidden" name="deviceName" value={pickedDevice?.name ?? ''} />
          <Label htmlFor="assign-device">{mine.length ? 'Add another module' : 'Module'}</Label>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <Select
              id="assign-device"
              name="deviceId"
              value={picked}
              onChange={(e) => setPicked(e.target.value)}
              className="sm:flex-1"
            >
              <option value="">Choose a module…</option>
              {free.length > 0 && (
                <optgroup label="Not assigned to anybody">
                  {free.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} · {modelLabel(d.model)}
                    </option>
                  ))}
                </optgroup>
              )}
              {taken.length > 0 && (
                <optgroup label="Already with another client">
                  {taken.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} · {modelLabel(d.model)} — now with {ownerLabel(d)}
                    </option>
                  ))}
                </optgroup>
              )}
            </Select>
            <SubmitButton pendingLabel="Assigning…" className="w-full sm:w-auto" disabled={!picked}>
              Assign
            </SubmitButton>
          </div>
        </form>

        <div aria-live="polite" className="mt-3">
          {state && !state.ok && (
            <p
              role="alert"
              className="max-w-prose rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
            >
              {state.message}
            </p>
          )}
          {state?.ok && <p className="text-sm font-medium text-brand-700">{state.message}</p>}
        </div>
      </CardBody>
    </Card>
  );
}

// The M30 is still called "Mysti" inside the equipment server; nobody in the
// office calls it that.
function modelLabel(model: string): string {
  return model.toLowerCase() === 'mysti' ? 'M30' : model;
}

function ownerLabel(d: AssignableDevice): string {
  return d.client?.company || 'an unnamed client';
}
