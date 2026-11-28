// Server-side helpers for talking to the M60 fitotech backend.
//
// Used to fetch cartridge-cycle photos for the Cartridges hub. Authenticates
// with the shared CRM_API_TOKEN (M60 already uses it outbound to us; reusing
// for the reverse direction keeps one secret to rotate).

const BASE = process.env.FITOTECH_API_URL || 'https://app.fitotech.lu';
const TOKEN = process.env.CRM_API_TOKEN;

export type CyclePhoto = { event_id: number; url: string; ts: string };

// Fetch photos for one device + slot, optionally bounded by an ISO ts window.
// Pass slotIndex + crop so M60 can drop photos where the AI saw a *different*
// crop in that slot — fixes the "first 2 photos are the new covered batch"
// bug when a cycle was just replaced (the detection photo's ts predates
// completedAt by a few seconds and slips through a pure ts <= bound).
// Returns [] on any non-OK response.
export async function fetchCyclePhotos(
  deviceId: number,
  since: Date | null,
  until: Date | null = null,
  slotIndex: number | null = null,
  crop: string | null = null,
): Promise<CyclePhoto[]> {
  if (!TOKEN) return [];
  const qs = new URLSearchParams({ device_id: String(deviceId) });
  if (since) qs.set('since', toSqlTs(since));
  if (until) qs.set('until', toSqlTs(until));
  if (slotIndex != null) qs.set('slot_index', String(slotIndex));
  if (crop) qs.set('crop', crop);
  try {
    const r = await fetch(`${BASE}/api/cartridge-photos?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${TOKEN}` },
      // Avoid stale next-server cache: photos can land mid-cycle and we want
      // table renders to reflect that, not last hour's snapshot.
      cache: 'no-store',
    });
    if (!r.ok) return [];
    const json = (await r.json()) as { photos?: CyclePhoto[] };
    return (json.photos ?? []).map((p) => ({ ...p, url: absolutize(p.url) }));
  } catch {
    return [];
  }
}

// M60 uses sqlite CURRENT_TIMESTAMP (UTC) → "YYYY-MM-DD HH:MM:SS"; turning
// a JS Date into that form matches the column type for >= / <= comparisons.
function toSqlTs(d: Date): string {
  return d.toISOString().replace('T', ' ').replace(/\.\d+Z$/, '');
}

function absolutize(u: string): string {
  if (u.startsWith('http://') || u.startsWith('https://')) return u;
  return BASE.replace(/\/+$/, '') + (u.startsWith('/') ? u : '/' + u);
}

// Delete one cycle photo by its M60 event id. Returns true on 2xx. Caller
// is responsible for removing it from any in-memory list it's rendering.
export async function deleteCyclePhotoById(eventId: number): Promise<boolean> {
  if (!TOKEN) return false;
  try {
    const r = await fetch(`${BASE}/api/cartridge-photos/${eventId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${TOKEN}` },
      cache: 'no-store',
    });
    return r.ok;
  } catch {
    return false;
  }
}
