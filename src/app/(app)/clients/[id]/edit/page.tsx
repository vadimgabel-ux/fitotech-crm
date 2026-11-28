import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { ClientForm, type ClientInitial } from '../../ClientForm';
import { ArchiveButton } from '../../ArchiveButton';
import { CartridgeBalance } from './CartridgeBalance';
import { ClientOrders } from './ClientOrders';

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
        actions={<ArchiveButton id={client.id} active={client.active} />}
      />
      <Card>
        <CardBody>
          <ClientForm initial={initial} />
        </CardBody>
      </Card>
      <ClientOrders clientId={client.id} />
      <CartridgeBalance clientId={client.id} />
    </div>
  );
}
