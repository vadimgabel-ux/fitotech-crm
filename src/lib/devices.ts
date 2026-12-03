// ─────────────────────────────────────────────────────────────────────
// Reading the growing modules out of the equipment server.
//
// The equipment server (app.fitotech.lu — Express + SQLite, the thing that
// actually keeps the plants alive) now exposes a small read-only API under
// /api/external/*. This module is the only place in the CRM that calls it.
//
// Two rules shape every function here:
//
//   1. **Nothing throws.** The equipment server is a different host on a
//      different stack and it is allowed to be down, slow or mid-deploy. A
//      client page is a business screen: it must render the orders, tasks
//      and cartridges it already has, and say in one line that the
//      equipment server could not be reached. A crash or a blank panel
//      would make the CRM look broken because something else is.
//
//   2. **A deadline, always.** `fetch` with no signal waits as long as the
//      far side feels like, and a server component that waits is a client
//      page that never paints. Four seconds is already longer than anyone
//      will tolerate standing in a growing room.
//
// Config: FITOTECH_API_URL (same variable src/lib/fitotech-api.ts reads)
// and CRM_API_TOKEN, the shared service token M60 already uses in the
// other direction. No new secret.
// ─────────────────────────────────────────────────────────────────────

const BASE = (process.env.FITOTECH_API_URL || 'https://app.fitotech.lu').replace(/\/+$/, '');
const TOKEN = process.env.CRM_API_TOKEN;

/** How long a business screen may wait for the equipment server. */
const TIMEOUT_MS = 4_000;

// ── Shapes, as the equipment server sends them ───────────────────────
// Deliberately narrow: no device token, no QR token, no nameplate
// password. The server does not send them, and nothing here would know
// what to do with them if it did.

export type FleetSlot = {
  slot_index: number;
  label: string | null;
  crop: string | null;
  cycle_number: number | null;
  /** "YYYY-MM-DD" — a date, not a timestamp. */
  cycle_started_at: string | null;
  /** Day 1 is the start day. Null when no cycle is running. */
  cycle_day: number | null;
  /** Expected length of this crop's cycle, in days. Null if unknown. */
  cycle_days: number | null;
  phase: string | null;
};

export type FleetDevice = {
  id: number;
  serial: string;
  name: string;
  model: string;
  location: string | null;
  online: boolean;
  /** UTC "YYYY-MM-DD HH:MM:SS", or null for a module never heard from. */
  last_seen: string | null;
  firmware_ver: number | null;
  tank_l: number | null;
  light_phase: string | null;
  slots: FleetSlot[];
};

export type EquipmentClient = {
  id: number;
  company: string | null;
  phone: string | null;
  address: string | null;
  crm_client_id: string | null;
  device_count: number;
};

/** Why we have no data. Each value maps to one sentence on screen. */
export type FleetFailure =
  | 'not-configured'  // FITOTECH_API_URL / CRM_API_TOKEN missing in this env
  | 'unauthorised'    // the token is set but the equipment server rejected it
  | 'unreachable'     // DNS, refused, TLS, or our four seconds ran out
  | 'bad-response';   // 5xx, or JSON that is not the shape above

/**
 * Either data or a reason. A discriminated union rather than
 * `devices: []` plus a nullable error, because "no modules" and "could
 * not ask" are different sentences and the panel must not print the
 * reassuring one when it means the worrying one.
 */
export type FleetResult<T> = ({ ok: true } & T) | { ok: false; failure: FleetFailure };

// ── The one fetch ────────────────────────────────────────────────────

async function get<T>(path: string): Promise<FleetResult<{ data: T }>> {
  if (!TOKEN) return { ok: false, failure: 'not-configured' };

  // AbortController rather than AbortSignal.timeout so the timer is
  // cleared on the happy path too — an orphaned 4 s timer per render
  // keeps the Node event loop awake for no reason.
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(`${BASE}${path}`, {
      headers: { Authorization: `Bearer ${TOKEN}` },
      signal: ctl.signal,
      // Device state changes minute to minute. A cached answer here would
      // show yesterday's cycle day, which is worse than no answer.
      cache: 'no-store',
    });
    if (r.status === 401 || r.status === 403) return { ok: false, failure: 'unauthorised' };
    if (!r.ok) {
      console.error(`[devices] ${path} → HTTP ${r.status}`);
      return { ok: false, failure: 'bad-response' };
    }
    const json = (await r.json()) as unknown;
    if (!json || typeof json !== 'object') return { ok: false, failure: 'bad-response' };
    return { ok: true, data: json as T };
  } catch (e) {
    // AbortError, ECONNREFUSED, ENOTFOUND, TLS failures, a body that is
    // not JSON — all the same thing to the person reading the screen.
    console.error(`[devices] ${path} unreachable:`, e instanceof Error ? e.message : e);
    return { ok: false, failure: 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
}

async function post<T>(
  path: string,
  method: 'PUT' | 'POST',
  body: unknown,
): Promise<FleetResult<{ data: T }> | { ok: false; failure: FleetFailure; message?: string }> {
  if (!TOKEN) return { ok: false, failure: 'not-configured' };
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(`${BASE}${path}`, {
      method,
      headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctl.signal,
      cache: 'no-store',
    });
    if (r.status === 401 || r.status === 403) return { ok: false, failure: 'unauthorised' };
    if (!r.ok) {
      // The equipment server answers a refused link with a readable
      // sentence (409 when another client already holds that CRM id);
      // pass it through rather than replacing it with "something failed".
      let message: string | undefined;
      try {
        const j = (await r.json()) as { error?: string };
        if (typeof j?.error === 'string') message = j.error;
      } catch {
        /* non-JSON error body — the generic sentence will do */
      }
      return { ok: false, failure: 'bad-response', message };
    }
    return { ok: true, data: (await r.json()) as T };
  } catch (e) {
    console.error(`[devices] ${method} ${path} unreachable:`, e instanceof Error ? e.message : e);
    return { ok: false, failure: 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
}

// ── What the CRM asks for ────────────────────────────────────────────

/**
 * The modules belonging to one CRM client.
 *
 * `linked: false` means no equipment-server client carries this CRM id —
 * the ordinary case, since most clients buy greens and will never own a
 * cabinet. It is not an error and must not be rendered as one.
 */
export async function fetchClientDevices(
  crmClientId: string,
): Promise<FleetResult<{ linked: boolean; devices: FleetDevice[] }>> {
  const r = await get<{ linked?: boolean; devices?: FleetDevice[] }>(
    `/api/external/clients/${encodeURIComponent(crmClientId)}/devices`,
  );
  if (!r.ok) return r;
  return {
    ok: true,
    linked: !!r.data.linked,
    devices: Array.isArray(r.data.devices) ? r.data.devices : [],
  };
}

/** One module's state, with a telemetry count and the newest reading. */
export async function fetchDevice(deviceId: number): Promise<
  FleetResult<{
    device: FleetDevice & {
      client: { id: number; company: string | null; crm_client_id: string | null } | null;
      telemetry: { count: number; latest: Record<string, number | string | null> | null };
    };
  }>
> {
  const r = await get<FleetDevice>(`/api/external/devices/${deviceId}`);
  if (!r.ok) return r;
  return { ok: true, device: r.data as never };
}

/** Counts across the whole park, for a future overview screen. */
export async function fetchFleetSummary(): Promise<
  FleetResult<{
    summary: {
      generated_at: string;
      devices: {
        total: number;
        online: number;
        offline: number;
        at_clients: number;
        at_linked_clients: number;
        /** Fitotech's own production kit. A permanent, ordinary state. */
        our_own: number;
        by_model: Record<string, number>;
      };
      clients: { total: number; linked: number; unlinked: number };
    };
  }>
> {
  const r = await get<never>('/api/external/fleet/summary');
  if (!r.ok) return r;
  return { ok: true, summary: r.data as never };
}

/** The equipment-side clients, for the link screen's chooser. */
export async function fetchEquipmentClients(): Promise<
  FleetResult<{ clients: EquipmentClient[] }>
> {
  const r = await get<{ clients?: EquipmentClient[] }>('/api/external/clients');
  if (!r.ok) return r;
  return { ok: true, clients: Array.isArray(r.data.clients) ? r.data.clients : [] };
}

/**
 * Write the link: equipment client `equipmentClientId` is CRM client
 * `crmClientId`, or nobody when it is null. Optionally give that equipment
 * client a company name at the same time — one of the four has none, and
 * "unnamed" is not something anybody should have to recognise twice.
 *
 * The equipment server owns both columns; see the comment on the action in
 * admin/equipment. Returns the operator-readable reason on refusal, so a
 * 409 ("already linked to Hespera") reaches the screen as itself.
 */
export async function setEquipmentClientLink(
  equipmentClientId: number,
  crmClientId: string | null,
  company?: string | null,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const body: { crm_client_id: string | null; company?: string } = {
    crm_client_id: crmClientId,
  };
  // Only send `company` when there is something to set. An absent key
  // leaves the equipment server's value alone; an empty string would be a
  // request to blank a name somebody typed.
  if (company != null && company.trim() !== '') body.company = company.trim();

  const r = await post<{ ok: boolean }>(
    `/api/external/clients/${equipmentClientId}/crm-link`,
    'PUT',
    body,
  );
  if (r.ok) return { ok: true };
  return { ok: false, message: failureMessage(r.failure, 'message' in r ? r.message : undefined) };
}

/** One row of the "assign equipment" chooser: a module and who has it now. */
export type AssignableDevice = {
  id: number;
  serial: string;
  name: string;
  model: string;
  location: string | null;
  online: boolean;
  /** null = not assigned to anybody. */
  client: { id: number; company: string | null; crm_client_id: string | null } | null;
};

/**
 * Every module the equipment server will let this CRM assign, with its
 * current owner. Hespera's Cloud9 units are not in the list — the equipment
 * server leaves them out, they are another company's.
 */
export async function fetchAssignableDevices(): Promise<
  FleetResult<{ devices: AssignableDevice[] }>
> {
  const r = await get<{ devices?: AssignableDevice[] }>('/api/external/devices');
  if (!r.ok) return r;
  return { ok: true, devices: Array.isArray(r.data.devices) ? r.data.devices : [] };
}

/**
 * Hand module `deviceId` to a CRM client, or take it back when `owner` is
 * null.
 *
 * The equipment server finds its own record for that CRM client — by the
 * link, then by e-mail — and creates one if there is none, so a webshop buyer
 * who became a client five minutes ago can be given a module without anybody
 * opening the equipment app. It never e-mails the customer; access to the app
 * is sent from the app, on purpose.
 */
export async function setDeviceOwner(
  deviceId: number,
  owner: {
    crmClientId: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
  } | null,
): Promise<
  | { ok: true; created: boolean; movedFrom: string | null }
  | { ok: false; message: string }
> {
  const body = owner
    ? {
        crm_client_id: owner.crmClientId,
        name: owner.name,
        email: owner.email ?? '',
        phone: owner.phone ?? '',
        address: owner.address ?? '',
      }
    : { crm_client_id: null };
  const r = await post<{
    created?: boolean;
    moved_from?: { company: string | null } | null;
  }>(`/api/external/devices/${deviceId}/owner`, 'PUT', body);
  if (r.ok) {
    return {
      ok: true,
      created: !!r.data.created,
      movedFrom: r.data.moved_from ? r.data.moved_from.company || 'another client' : null,
    };
  }
  return { ok: false, message: failureMessage(r.failure, 'message' in r ? r.message : undefined) };
}

// ── Which equipment takes cartridges ─────────────────────────────────
//
// Only the M line does: M30 (sold as Mysti) and M60. FT-7 and FT-100 are
// not cartridge machines at all, so a cartridge panel on the page of a
// client who owns two FT-7 units is noise — it invites a question about a
// balance that does not exist for them.
//
// Model strings as the equipment server stores them in `devices.model`,
// lower-cased on comparison because they are written by firmware headers
// and by hand in the admin screen, and both have been inconsistent.
/**
 * A module's model as people say it. The equipment server still calls the M30
 * "Mysti" internally (it is a key there, tied to firmware), and nobody in the
 * office or among the clients uses that word — so it never reaches a screen.
 */
export function modelLabel(model: string | null | undefined): string {
  const m = String(model ?? '');
  return m.toLowerCase() === 'mysti' ? 'M30' : m;
}

const CARTRIDGE_MODELS = new Set(['m30', 'm60', 'mysti']);

/** Does this client own at least one cartridge-fed module? */
export function ownsCartridgeEquipment(devices: FleetDevice[]): boolean {
  return devices.some((d) => CARTRIDGE_MODELS.has(String(d.model).toLowerCase()));
}

// ── Turning a failure into a sentence ────────────────────────────────

/**
 * One honest line per failure. No exclamation marks, no "oops", and never
 * "no modules" when the truth is "could not ask".
 */
export function failureMessage(failure: FleetFailure, detail?: string): string {
  if (detail) return detail;
  switch (failure) {
    case 'not-configured':
      return 'The equipment server is not configured in this environment, so module data is unavailable here.';
    case 'unauthorised':
      return 'The equipment server rejected our service token, so modules cannot be read until it is rotated on both sides.';
    case 'unreachable':
      return 'The equipment server could not be reached. The modules are unaffected — only this panel is.';
    case 'bad-response':
      return 'The equipment server answered with an error. The modules are unaffected — only this panel is.';
  }
}

// ── Small display helpers ────────────────────────────────────────────

/**
 * Where a module lives in the browser.
 *
 * Cloud9 cabinets are Hespera-branded and served from app.hespera.art;
 * everything else from app.fitotech.lu. Neither app has a per-device URL
 * — its SPA selects a device in JavaScript with no route behind it — so
 * this opens the dashboard, and the label says so rather than promising a
 * jump that does not happen.
 */
export function deviceAppUrl(model: string): string {
  return String(model).toLowerCase() === 'cloud9' ? 'https://app.hespera.art' : BASE;
}

/**
 * The equipment server writes `last_seen` as a UTC SQL timestamp
 * ("2026-11-28 20:10:05") with no zone marker. `new Date()` on that
 * string reads it in the *server's* zone, which is UTC in Docker and
 * Luxembourg on a laptop — an hour or two of drift either way. So the
 * marker is added explicitly before parsing, exactly as the equipment
 * server does when it decides whether a module is online.
 */
export function parseFleetTimestamp(ts: string | null): Date | null {
  if (!ts) return null;
  const d = new Date(`${ts.replace(' ', 'T')}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "YYYY-MM-DD" from the equipment server → a Date at Luxembourg midnight. */
export function parseFleetDate(date: string | null): Date | null {
  if (!date) return null;
  const d = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}
