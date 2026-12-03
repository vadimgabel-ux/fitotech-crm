// The growing modules this client actually has.
//
// Everything above this card is Postgres. This one is the only panel on the
// page that asks another machine — the equipment server on app.fitotech.lu,
// which owns every fact about a cabinet. So it has one more state than the
// others: not "empty" and "full", but "could not ask", "nothing linked",
// "linked but no modules", and "here they are".
//
// All four are written out below as sentences, because the difference
// matters to the person reading. "No modules" when the truth is "the
// equipment server is down" would have him driving to a growing room.
//
// `fetchClientDevices` never throws (see src/lib/devices.ts), so nothing
// here needs a try/catch and the rest of the page renders either way.

import Link from 'next/link';
import { Card, CardBody } from '@/components/ui/Card';
import { fmtDateTimeLux } from '@/lib/date';
import {
  failureMessage,
  deviceAppUrl,
  modelLabel,
  parseFleetTimestamp,
  type FleetDevice,
  type FleetSlot,
  type FleetResult,
} from '@/lib/devices';

const HEADING = 'Installations';

// The fetch happens once, in the page, because the page needs the same answer
// to decide whether a cartridge panel belongs on this client at all. Two
// components each calling the equipment server would be two round trips to
// another host for one question.
export function ClientDevices({
  result,
}: {
  result: FleetResult<{ linked: boolean; devices: FleetDevice[] }>;
}) {
  // 1. Could not ask. Say so plainly, name what is unaffected, and do not
  //    pretend the answer is zero.
  if (!result.ok) {
    return (
      <Shell>
        <p className="text-sm text-neutral-600 max-w-prose">{failureMessage(result.failure)}</p>
      </Shell>
    );
  }

  // 2. No equipment-server client carries this CRM id. The ordinary case —
  //    most clients buy greens and will never own a cabinet — so this is a
  //    statement, not a warning, with the way to fix it if it is wrong.
  if (!result.linked) {
    return (
      <Shell>
        {/* The link is a button box rather than an underlined phrase inside
            the sentence: inline text is 17 px tall and cannot be hit with a
            thumb (ui-guidelines §4). */}
        <p className="max-w-prose text-sm text-neutral-600">
          This client is not linked to an equipment-server client, so there are no modules to
          show. If they do have one, link the two records and they will appear here.
        </p>
        <Link
          href="/admin/equipment"
          className="-mx-3 mt-1 inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-brand-700 hover:underline active:bg-brand-50/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          Equipment link page
        </Link>
      </Shell>
    );
  }

  // 3. Linked, and owns nothing. Also ordinary: a client can be on the
  //    equipment server for cartridge billing without a cabinet.
  if (result.devices.length === 0) {
    return (
      <Shell>
        <p className="text-sm text-neutral-600 max-w-prose">
          This client is linked to the equipment server but has no growing modules registered to
          them. A module appears here as soon as one is assigned to their account.
        </p>
      </Shell>
    );
  }

  const devices = result.devices;
  const online = devices.filter((d) => d.online).length;

  return (
    <Card className="mt-4 overflow-hidden">
      <CardBody className="pb-4">
        <div className="font-display font-semibold">{HEADING}</div>
        <p className="mt-0.5 text-sm text-neutral-500 tabular-nums">
          {devices.length} {devices.length === 1 ? 'module' : 'modules'} · {online} online
          {online < devices.length && ` · ${devices.length - online} offline`}
        </p>
        <p className="sr-only">
          Live from the equipment server. Status and cycle days are as the growing app reports
          them.
        </p>
      </CardBody>

      {/* Phone: one card per module, the whole card tappable. */}
      <ul className="md:hidden border-t border-neutral-200 divide-y divide-neutral-200">
        {devices.map((d) => (
          <li key={d.id}>
            <a
              href={deviceAppUrl(d.model)}
              target="_blank"
              rel="noopener noreferrer"
              className="block p-4 min-h-11 active:bg-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium text-neutral-900">{d.name}</span>
                <StatusBadge device={d} />
              </div>
              <div className="mt-1 text-xs text-neutral-500">
                {[modelLabel(d.model), d.location, `Firmware ${d.firmware_ver ?? '—'}`]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
              <div className="mt-2 space-y-1">
                {d.slots.length === 0 ? (
                  <p className="text-sm text-neutral-500">No trays reported.</p>
                ) : (
                  d.slots.map((s) => <SlotLine key={s.slot_index} slot={s} />)
                )}
              </div>
              <div className="mt-2 text-xs text-brand-700">
                {new URL(deviceAppUrl(d.model)).host} — opens the dashboard
              </div>
            </a>
          </li>
        ))}
      </ul>

      {/* Desk: the same modules as a table. Five columns. */}
      <table className="hidden md:table w-full text-sm border-t border-neutral-200">
        <caption className="sr-only">
          Installations registered to this client on the equipment server
        </caption>
        <thead className="bg-neutral-50 text-left text-neutral-600">
          <tr>
            <th scope="col" className="px-4 py-2 font-medium">Module</th>
            <th scope="col" className="px-4 py-2 font-medium">Model</th>
            <th scope="col" className="px-4 py-2 font-medium">Location</th>
            <th scope="col" className="px-4 py-2 font-medium">Status</th>
            <th scope="col" className="px-4 py-2 font-medium">Growing now</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200">
          {devices.map((d) => (
            <tr key={d.id} className="hover:bg-neutral-50 focus-within:bg-neutral-50">
              <td className="px-4 py-2.5 font-medium text-neutral-900">
                <a
                  href={deviceAppUrl(d.model)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  title={`Open ${new URL(deviceAppUrl(d.model)).host}`}
                >
                  {d.name}
                </a>
                <div className="text-xs font-normal text-neutral-500 tabular-nums">{d.serial}</div>
              </td>
              <td className="px-4 py-2.5 text-neutral-700">{modelLabel(d.model)}</td>
              <td className="px-4 py-2.5 text-neutral-700">{d.location || '—'}</td>
              <td className="px-4 py-2.5">
                <StatusBadge device={d} />
              </td>
              <td className="px-4 py-2.5">
                {d.slots.length === 0 ? (
                  <span className="text-neutral-500">No trays reported</span>
                ) : (
                  <div className="space-y-1">
                    {d.slots.map((s) => (
                      <SlotLine key={s.slot_index} slot={s} />
                    ))}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

// The card chrome every state shares, so the four of them read as one panel
// rather than four designs.
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <Card className="mt-4">
      <CardBody>
        <div className="font-display font-semibold mb-1">{HEADING}</div>
        {children}
      </CardBody>
    </Card>
  );
}

// Online, offline, or never heard from. The word carries the meaning; the
// colour only reinforces it, and the offline case says *when* rather than
// just that it is down — "offline" alone tells nobody whether to worry.
function StatusBadge({ device }: { device: FleetDevice }) {
  if (device.online) {
    return (
      <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
        Online
      </span>
    );
  }
  const seen = parseFleetTimestamp(device.last_seen);
  return (
    <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-neutral-600">
      {seen ? (
        <>
          Offline <span className="font-normal tabular-nums">since {fmtDateTimeLux(seen)}</span>
        </>
      ) : (
        'Never reported'
      )}
    </span>
  );
}

// One tray: what is in it and how far through its cycle it is.
//
// `cycle_day` counts the start day as day 1, the same arithmetic the
// equipment server's own screens use, so the number here matches the number
// the operator reads in the app. An over-run cycle (day 31 of 14) is shown
// as it is rather than clamped — it is real, and it usually means somebody
// has not recorded a harvest.
function SlotLine({ slot }: { slot: FleetSlot }) {
  const label = slot.label || `Tray ${slot.slot_index + 1}`;
  if (!slot.crop) {
    return (
      <div className="text-sm text-neutral-500">
        <span className="text-neutral-400">{label}:</span> empty
      </div>
    );
  }
  const over = slot.cycle_day != null && slot.cycle_days != null && slot.cycle_day > slot.cycle_days;
  return (
    <div className="text-sm text-neutral-800">
      <span className="text-neutral-500">{label}:</span>{' '}
      <span className="font-medium">{slot.crop}</span>
      {slot.cycle_day != null && (
        <span className={`tabular-nums ${over ? ' text-amber-700' : ' text-neutral-600'}`}>
          {' '}
          — day {slot.cycle_day}
          {slot.cycle_days != null && ` of ${slot.cycle_days}`}
          {over && ' (over)'}
        </span>
      )}
      {slot.phase && <span className="text-neutral-500"> · {slot.phase}</span>}
    </div>
  );
}
