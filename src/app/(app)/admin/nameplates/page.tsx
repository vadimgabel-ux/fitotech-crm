import { requireAdmin } from '@/lib/session';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { NameplateForm } from './NameplateForm';

// Manufacturer nameplate generator. Standalone tool: the operator types in
// the per-device data (serial, invite tokens, initial credentials) and
// clicks "Preview" → PDF opens in a new tab, prints on the 76×50mm label
// stock. No persistence — the label IS the record.
export const dynamic = 'force-dynamic';

const TG_BOT_USERNAME = 'fitotechm60_2bot';

export default async function NameplatesPage() {
  await requireAdmin();

  return (
    <div>
      <PageHeader
        title="M60 nameplates"
        subtitle="76×50 mm label with S/N, CE + WEEE marks, Telegram pairing QR + Web app QR, initial credentials"
        accent
      />
      <Card>
        <CardBody>
          <NameplateForm botUsername={TG_BOT_USERNAME} />
        </CardBody>
      </Card>
    </div>
  );
}
