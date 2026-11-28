import { requireAdmin } from '@/lib/session';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { loadCompanySettings } from '@/lib/invoice';
import { CompanyForm } from './CompanyForm';

export const dynamic = 'force-dynamic';

export default async function CompanyPage() {
  await requireAdmin();
  const s = await loadCompanySettings();

  return (
    <div className="max-w-2xl mx-auto">
      <PageHeader title="Company" subtitle="These fields appear on every invoice." />
      <Card>
        <CardBody>
          <CompanyForm
            initial={{
              name: s.name,
              addressLine1: s.addressLine1,
              addressLine2: s.addressLine2,
              postalCode: s.postalCode,
              city: s.city,
              country: s.country,
              vatNumber: s.vatNumber,
              rcsNumber: s.rcsNumber,
              iban: s.iban,
              bic: s.bic,
              email: s.email,
              phone: s.phone,
              website: s.website,
              invoicePrefix: s.invoicePrefix,
              invoiceNextSequence: s.invoiceNextSequence,
              defaultVatRate: s.defaultVatRate.toString(),
              defaultPaymentDays: s.defaultPaymentDays,
              invoiceFooter: s.invoiceFooter,
            }}
          />
        </CardBody>
      </Card>
    </div>
  );
}
