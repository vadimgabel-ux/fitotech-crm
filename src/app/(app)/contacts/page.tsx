import { PeopleList, type PeopleSearchParams } from './PeopleList';

// People · Leads.
//
// The URL stays /contacts: every bookmark, every revalidatePath and every link
// in Today, Tasks and Scan already points here, and this is the same list of
// the same people — it is the name that was wrong. A lead and a contact were
// never two things.
export const dynamic = 'force-dynamic';

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<PeopleSearchParams>;
}) {
  return <PeopleList kind="lead" searchParams={searchParams} />;
}
