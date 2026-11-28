import { createTask } from '../leads/actions';

// Quick "add a task / reminder" form. Reused on the agenda and on a lead's page
// (pass leadId to attach it to that lead).
export function AddTaskForm({ leadId, channelDefault }: { leadId?: string; channelDefault?: string }) {
  return (
    <form action={createTask} className="flex flex-wrap items-center gap-2">
      {leadId && <input type="hidden" name="leadId" value={leadId} />}
      <input
        name="title"
        required
        placeholder={leadId ? 'Add a task for this lead…' : 'Add a task or reminder…'}
        className="flex-1 min-w-[12rem] h-9 px-3 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
      />
      <input
        type="datetime-local"
        name="dueAt"
        title="When to do it (optional)"
        className="h-9 px-2 rounded-lg border border-neutral-300 text-xs text-neutral-600"
      />
      <select
        name="channel"
        defaultValue={channelDefault ?? ''}
        title="Type (optional)"
        className="h-9 px-2 rounded-lg border border-neutral-300 text-xs text-neutral-600"
      >
        <option value="">— type —</option>
        <option value="call">📞 Call</option>
        <option value="email">✉ Email</option>
        <option value="visit">📍 Visit</option>
        <option value="linkedin">LinkedIn</option>
        <option value="instagram">Instagram</option>
        <option value="whatsapp">WhatsApp</option>
        <option value="other">• Other</option>
      </select>
      <button
        type="submit"
        className="inline-flex items-center h-9 px-4 rounded-full text-sm font-semibold text-white bg-gradient-to-r from-brand-600 to-emerald-500 shadow shadow-brand-500/25 hover:scale-[1.02] transition-all"
      >
        Add
      </button>
    </form>
  );
}
