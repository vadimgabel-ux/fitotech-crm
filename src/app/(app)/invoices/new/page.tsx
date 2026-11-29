import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { loadCompanySettings } from '@/lib/invoice';
import { InvoiceBuilder } from '../InvoiceBuilder';
import { luxDateInputValue } from '@/lib/date';

export const dynamic = 'force-dynamic';

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ client?: string }>;
}) {
  const { client: clientParam } = await searchParams;
  const [clients, products, company] = await Promise.all([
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

  const today = luxDateInputValue();
  const due = new Date();
  due.setDate(due.getDate() + company.defaultPaymentDays);
  const defaultDueAt = luxDateInputValue(due);

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader title="New invoice" subtitle={`Next number: ${company.invoicePrefix}${company.invoiceNextSequence}`} />
      <Card>
        <CardBody>
          <InvoiceBuilder
            clients={clients}
            products={products.map((p) => ({ ...p, defaultVatRate: p.defaultVatRate.toString() }))}
            today={today}
            defaultDueAt={defaultDueAt}
            defaultClientId={clientParam}
          />
        </CardBody>
      </Card>
    </div>
  );
}
