'use client';

import { sendTouch, skipTouch, sendTestTouch } from '../actions';

export function SendTouchButton({ id, to, subject }: { id: string; to: string; subject: string }) {
  return (
    <div className="flex items-center gap-2">
      <form
        action={sendTouch}
        onSubmit={(e) => {
          if (!confirm(`Send this email now?\n\nTo: ${to}\nSubject: ${subject}\n\nIt will be sent from i@fitotech.lu.`)) {
            e.preventDefault();
          }
        }}
      >
        <input type="hidden" name="id" value={id} />
        <button
          type="submit"
          className="inline-flex items-center justify-center h-9 px-4 rounded-full text-sm font-semibold text-white bg-gradient-to-r from-brand-600 to-emerald-500 shadow-lg shadow-brand-500/25 hover:scale-[1.02] transition-all"
        >
          Send now →
        </button>
      </form>
      <form action={sendTestTouch}>
        <input type="hidden" name="id" value={id} />
        <button type="submit" className="inline-flex items-center justify-center h-9 px-3 rounded-full text-sm font-medium text-gray-700 border border-gray-200 hover:border-brand-400 hover:text-brand-700">
          Send test to me
        </button>
      </form>
      <form action={skipTouch} onSubmit={(e) => { if (!confirm('Mark this touch as skipped?')) e.preventDefault(); }}>
        <input type="hidden" name="id" value={id} />
        <button type="submit" className="text-xs text-neutral-400 hover:text-neutral-600">skip</button>
      </form>
    </div>
  );
}
