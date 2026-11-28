'use client';

import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { sendTouch, skipTouch, sendTestTouch } from '../actions';

export function SendTouchButton({ id, to, subject }: { id: string; to: string; subject: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <form action={sendTouch}>
        <input type="hidden" name="id" value={id} />
        <ConfirmSubmitButton
          variant="primary"
          confirmVariant="primary"
          title="Send this email now?"
          consequence={
            <>
              &ldquo;<strong className="font-semibold">{subject}</strong>&rdquo; goes to{' '}
              <strong className="font-semibold">{to}</strong> from i@fitotech.lu as soon as you
              confirm. An e-mail cannot be unsent.
            </>
          }
          confirmLabel="Send email"
          cancelLabel="Not yet"
          pendingLabel="Sending…"
        >
          Send now →
        </ConfirmSubmitButton>
      </form>
      <form action={sendTestTouch}>
        <input type="hidden" name="id" value={id} />
        <SubmitButton variant="secondary" pendingLabel="Sending test…">
          Send test to me
        </SubmitButton>
      </form>
      <form action={skipTouch}>
        <input type="hidden" name="id" value={id} />
        <ConfirmSubmitButton
          variant="secondary"
          confirmVariant="primary"
          title="Skip this touch?"
          consequence={
            <>
              This step is marked as skipped and no e-mail is sent to{' '}
              <strong className="font-semibold">{to}</strong>. The rest of the sequence carries on as
              planned.
            </>
          }
          confirmLabel="Skip this touch"
          cancelLabel="Keep it"
          pendingLabel="Skipping…"
        >
          Skip
        </ConfirmSubmitButton>
      </form>
    </div>
  );
}
