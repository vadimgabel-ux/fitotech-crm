import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { ClientForm, type ClientInitial } from '../../ClientForm';
import { ArchiveButton } from '../../ArchiveButton';
import { CartridgeBalance } from './CartridgeBalance';
import { ClientOrders } from './ClientOrders';
import { ClientTasks } from './ClientTasks';
import { ClientInvoices } from './ClientInvoices';
import { ClientDevices } from './ClientDevices';
import { AssignDevices } from './AssignDevices';
import { fetchClientDevices, fetchAssignableDevices, ownsCartridgeEquipment } from '@/lib/devices';

export const dynamic = 'force-dynamic';

export default async function EditClientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const client = await prisma.client.findUnique({ where: { id } });
  if (!client) notFound();

  // Asked once here rather than inside the panel, because the answer also
  // decides whether a cartridge panel belongs on this client's page at all.
  // `fetchClientDevices` never throws, so a dead equipment server costs this
  // page four seconds and one honest sentence, not a crash.
  // The chooser's list rides along in the same wait rather than adding a
  // second one: both go to the same host and neither throws.
  const [fleet, assignable] = await Promise.all([
    fetchClientDevices(client.id),
    fetchAssignableDevices(),
  ]);

  // Only the M line takes cartridges — M30 (sold as Mysti) and M60. FT-7 and
  // FT-100 are not cartridge machines, so a cartridge panel on the page of a
  // client who owns two FT-7 units is noise about a balance that cannot
  // exist for them.
  //
  // The fallback matters as much as the rule: when the equipment server
  // cannot be reached we fall back to local evidence — any cartridge ever
  // sold to this client — so a network failure can hide a panel that has
  // nothing in it, but never one that has figures in it.
  const soldCartridges = await prisma.cartridge.count({
    where: { soldToClientId: client.id },
  });
  const showCartridges =
    (fleet.ok && ownsCartridgeEquipment(fleet.devices)) || soldCartridges > 0;

  const initial: ClientInitial = {
    id: client.id,
    name: client.name,
    email: client.email,
    phone: client.phone,
    vatNumber: client.vatNumber,
    street: client.street,
    city: client.city,
    postalCode: client.postalCode,
    country: client.country,
    notes: client.notes,
  };

  // max-w-3xl, not max-w-xl: the page now carries three five-column tables at
  // `md:` and up, and 576 px is not enough for one. The phone layout is
  // unaffected — it is one column either way.
  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader
        title={client.name}
        subtitle={client.active ? 'Active client' : 'Archived'}
        actions={
          <>
            {/* The thing he asked for: set a task straight from the client.
                Also at the foot of the Tasks card, where the tasks are. */}
            <Link href={`/tasks/new?client=${client.id}`}>
              <Button variant="secondary" size="md">
                New task
              </Button>
            </Link>
            <ArchiveButton id={client.id} active={client.active} />
          </>
        }
      />
      <Card>
        <CardBody>
          <ClientForm initial={initial} />
        </CardBody>
      </Card>
      {/* ONE SCREEN ABOUT THIS PERSON, in three blocks of two:
            WHAT THEY HAVE  — installations, then the cartridges that feed them
            WHAT WE BILLED  — webshop orders, then invoices
            WHAT IS NEXT    — tasks

          Installations lead because they are the relationship: a hotel with
          three cabinets is a different conversation from a restaurant that
          buys crates, and that fact should not be four scrolls down on a
          390 px screen. Cartridges sit directly beneath them because they
          are a property of the installed M-series equipment — splitting the
          two with two money panels means scrolling back up to answer "what
          is growing in there, and does he have spares".

          Orders then invoices, in the order money moves: an order is placed,
          an invoice is raised. Both are history, so they sit in the middle,
          where a reader scans rather than reads.

          Tasks last, deliberately, for two reasons: it is the only panel
          that is about the future rather than the record, and it is the one
          with a primary action on it, which belongs in thumb reach at the
          foot of the screen rather than above three tables
          (ui-guidelines §4). "New task" is also in the header for the desk.

          Section order is a judgement, not a constraint — it is cheap to
          change and this comment is the argument to argue with. */}
      <ClientDevices result={fleet} />
      {/* No chooser when the equipment server did not answer: the panel above
          already says why, and an empty list would read as "no modules exist". */}
      {assignable.ok && (
        <AssignDevices clientId={client.id} clientName={client.name} devices={assignable.devices} />
      )}
      {showCartridges && <CartridgeBalance clientId={client.id} />}
      <ClientOrders clientId={client.id} />
      <ClientInvoices clientId={client.id} />
      <ClientTasks clientId={client.id} />
    </div>
  );
}
