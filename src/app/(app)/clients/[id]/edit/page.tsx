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

export const dynamic = 'force-dynamic';

export default async function EditClientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const client = await prisma.client.findUnique({ where: { id } });
  if (!client) notFound();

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

  return (
    <div className="max-w-xl mx-auto">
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
      {/* Details, then what they bought, then what we owe them, then their
          cartridges — one screen, read top to bottom. */}
      <ClientOrders clientId={client.id} />
      <ClientTasks clientId={client.id} />
      <CartridgeBalance clientId={client.id} />
    </div>
  );
}
