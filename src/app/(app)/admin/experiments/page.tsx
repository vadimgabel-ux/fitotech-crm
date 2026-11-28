import { redirect } from 'next/navigation';

// The experiments journal was merged into /cartridges (the unified hub).
// Active runs live under ?view=active; closed runs under ?view=completed.
// The per-cartridge edit page at /admin/experiments/[cartridgeId] still works
// as a deep link from the hub's "Edit →" buttons.
export const dynamic = 'force-dynamic';

export default function AdminExperimentsRedirect() {
  redirect('/cartridges?view=active');
}
