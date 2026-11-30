import { redirect } from 'next/navigation';

// /leads is where the lead list used to be. Leads are people now, and the
// people are in People → Leads, so that is what somebody following an old
// bookmark means. The campaign's own rows are a closed record behind Settings
// (/admin/lead-archive) and are nobody's starting point.
export default function LeadsRedirect() {
  redirect('/contacts');
}
