'use client';

import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';

// "skip" used to be a 12 px lowercase text link in text-neutral-400 (2.52:1),
// roughly 28 × 16 px, sitting a few pixels from "Mark as sent", and it mutated
// the sequence with no confirmation. Same action, as a 44 px control that says
// what it does. (ui-guidelines §4, §8)
export function SkipTouchButton({ who }: { who?: string }) {
  return (
    <ConfirmSubmitButton
      variant="secondary"
      confirmVariant="primary"
      title="Skip this step?"
      consequence={
        <>
          This step{who ? <> for <strong className="font-semibold">{who}</strong></> : null} is
          marked as skipped and nothing is sent. The rest of the sequence carries on as planned.
        </>
      }
      confirmLabel="Skip this step"
      cancelLabel="Keep it"
      pendingLabel="Skipping…"
    >
      Skip
    </ConfirmSubmitButton>
  );
}
