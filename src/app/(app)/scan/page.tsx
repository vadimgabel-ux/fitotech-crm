import { PageHeader } from '@/components/ui/PageHeader';
import { requireUser } from '@/lib/session';
import { MAX_CARD_BYTES, cardScanAvailable } from '@/lib/card-scan';
import { PAPER_CARD_NOTICE, followUpDue } from '@/lib/card-contacts';
import { cardPhotoStorageReady } from '@/lib/card-photo';
import { fmtDate } from '@/lib/date';
import { CardScanner } from './CardScanner';

// The scanner. One screen, one job: a card in his hand becomes a contact and a
// follow-up, with a person's eyes between the model and the database.
export const dynamic = 'force-dynamic';

export default async function ScanPage() {
  await requireUser();

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader
        title="Scan a card"
        subtitle="Photograph it, check the fields, save. Nothing is saved until you do."
      />

      {!cardPhotoStorageReady() && (
        <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[15px] text-amber-900 max-w-prose">
          This server has no upload directory configured, so the photo itself will not be kept. The
          fields still save.
        </p>
      )}

      <CardScanner
        available={cardScanAvailable()}
        maxBytes={MAX_CARD_BYTES}
        followUpDueLabel={fmtDate(followUpDue())}
        defaultNotice={PAPER_CARD_NOTICE}
      />
    </div>
  );
}
