import Link from 'next/link';
import { PageHeader } from '@/components/ui/PageHeader';
import { requireUser } from '@/lib/session';
import { MAX_CARD_BYTES, cardScanAvailable } from '@/lib/card-scan';
import { followUpDue } from '@/lib/card-contacts';
import { cardPhotoStorageReady } from '@/lib/card-photo';
import { fmtDate } from '@/lib/date';
import { CardScanner } from './CardScanner';

// The scanner. One screen, one job: a card in his hand becomes a lead and a
// follow-up, with a person's eyes between the model and the database.
//
// It is no longer a section of People — photographing a card is one of the two
// ways to start a new lead, not a place you go — so it carries its own way
// back up to the list it writes into. The URL is unchanged: it is a bookmark
// on a phone, used standing at a stand.
export const dynamic = 'force-dynamic';

export default async function ScanPage() {
  await requireUser();

  return (
    <div className="max-w-3xl mx-auto">
      <Link
        href="/contacts/new"
        className="inline-flex items-center min-h-11 -ml-1 px-1 text-sm text-neutral-500 hover:text-brand-700 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        ← New lead
      </Link>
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
      />
    </div>
  );
}
