'use client';

import { useRef } from 'react';
import type { LeadStatus } from '@prisma/client';
import { setLeadStatus } from './actions';

const STATUSES: LeadStatus[] = ['NEW', 'CONTACTED', 'DEMO', 'WON', 'LOST'];

export function LeadStatusControl({ id, status }: { id: string; status: LeadStatus }) {
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form action={setLeadStatus} ref={formRef}>
      <input type="hidden" name="id" value={id} />
      <select
        name="status"
        defaultValue={status}
        onChange={() => formRef.current?.requestSubmit()}
        className="h-8 px-2 pr-7 rounded-lg border border-neutral-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
      >
        {STATUSES.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>
    </form>
  );
}
