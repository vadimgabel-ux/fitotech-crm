import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { loadCompanySettings } from '@/lib/invoice';
import { InvoiceBuilder, type InvoiceInitial } from '../../InvoiceBuilder';

export const dynamic = 'force-dynamic';

export default async function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [invoice, clients, products, company] = await Promise.all([
    prisma.invoice.findUnique({
      where: { id },
      include: { items: { orderBy: { position: 'asc' } } },
    }),
    prisma.client.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
    prisma.product.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        unit: true,
        defaultPriceCents: true,
        defaultVatRate: true,
      },
    }),
    loadCompanySettings(),
  ]);

  if (!invoice) notFound();

  const today = new Date().toISOString().slice(0, 10);
  const due = new Date();
  due.setDate(due.getDate() + company.defaultPaymentDays);
  const defaultDueAt = due.toISOString().slice(0, 10);

  const initial: InvoiceInitial = {
    id: invoice.id,
    clientId: invoice.clientId,
    issuedAt: invoice.issuedAt.toISOString().slice(0, 10),
    dueAt: invoice.dueAt ? invoice.dueAt.toISOString().slice(0, 10) : '',
    notes: invoice.notes ?? '',
    items: invoice.items.map((it) => ({
      productId: it.productId,
      description: it.description,
      quantity: it.quantity,
      unit: it.unit,
      unitPriceCents: it.unitPriceCents,
      vatRate: Number(it.vatRate),
    })),
  };

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader
        title={`Edit ${invoice.number}`}
        subtitle={`${invoice.status} — number is preserved when saving`}
      />
      <Card>
        <CardBody>
          <InvoiceBuilder
            clients={clients}
            products={products.map((p) => ({ ...p, defaultVatRate: p.defaultVatRate.toString() }))}
            today={today}
            defaultDueAt={defaultDueAt}
            initial={initial}
          />
        </CardBody>
      </Card>
    </div>
  );
}
