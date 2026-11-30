import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

// One old lead link, sent somewhere that still answers the question behind it.
//
//   the lead was merged into a person  → that person, in People
//   the lead is campaign residue       → its row in the archive, read-only
//   no such lead                       → the Leads list
//
// A redirect rather than a page: there is no second screen for a lead any
// more, because there is no second kind of person.
export default async function LeadRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const lead = await prisma.lead.findUnique({
    where: { id },
    select: { id: true, contacts: { select: { id: true }, take: 1, orderBy: { createdAt: 'asc' } } },
  });

  if (!lead) redirect('/contacts');
  const person = lead.contacts[0];
  redirect(person ? `/contacts/${person.id}` : `/admin/lead-archive/${lead.id}`);
}
