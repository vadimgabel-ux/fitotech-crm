import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { loadCompanySettings } from '@/lib/invoice';
import { InvoiceBuilder, type InvoiceInitial } from '../../InvoiceBuilder';
import { luxDateInputValue } from '@/lib/date';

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
        priceIncludesVat: true,
      },
    }),
    loadCompanySettings(),
  ]);

  if (!invoice) notFound();

  const today = luxDateInputValue();
  const due = new Date();
  due.setDate(due.getDate() + company.defaultPaymentDays);
  const defaultDueAt = luxDateInputValue(due);

  const initial: InvoiceInitial = {
    id: invoice.id,
    clientId: invoice.clientId,
    issuedAt: luxDateInputValue(invoice.issuedAt),
    dueAt: invoice.dueAt ? luxDateInputValue(invoice.dueAt) : '',
    notes: invoice.notes ?? '',
    items: invoice.items.map((it) => ({
      productId: it.productId,
      description: it.description,
      quantity: it.quantity,
      unit: it.unit,
      unitPriceCents: it.unitPriceCents,
      vatRate: Number(it.vatRate),
      priceIncludesVat: it.priceIncludesVat,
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
