'use client';

import { useRef } from 'react';
import type { LeadStatus } from '@prisma/client';
import { Select } from '@/components/ui/Select';
import { setLeadStatus } from './actions';

const STATUSES: LeadStatus[] = ['NEW', 'CONTACTED', 'DEMO', 'WON', 'LOST'];

// The user sees words, not enum values (§10), and the control is a full 44 px
// Select rather than a 32 px one with 12 px text.
const LABEL: Record<LeadStatus, string> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  DEMO: 'Demo',
  WON: 'Won',
  LOST: 'Lost',
};

export function LeadStatusControl({ id, status }: { id: string; status: LeadStatus }) {
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form action={setLeadStatus} ref={formRef}>
      <input type="hidden" name="id" value={id} />
      <label htmlFor={`lead-status-${id}`} className="sr-only">
        Lead status
      </label>
      <Select
        id={`lead-status-${id}`}
        name="status"
        defaultValue={status}
        onChange={() => formRef.current?.requestSubmit()}
        className="w-auto text-sm"
      >
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {LABEL[s]}
          </option>
        ))}
      </Select>
    </form>
  );
}
