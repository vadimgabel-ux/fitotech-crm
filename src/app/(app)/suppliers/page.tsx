import { PeopleList, type PeopleSearchParams } from '../contacts/PeopleList';

// People · Suppliers — the same list, the same rows, the other kind of person.
// A supplier's `role` says what they supply (seeds, parts), because `kind` is
// what they are to us and `role` is what they do.
export const dynamic = 'force-dynamic';

export default async function SuppliersPage({
  searchParams,
}: {
  searchParams: Promise<PeopleSearchParams>;
}) {
  return <PeopleList kind="supplier" searchParams={searchParams} />;
}
