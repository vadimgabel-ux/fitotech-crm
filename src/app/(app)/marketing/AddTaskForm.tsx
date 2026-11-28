import { createTask } from '../leads/actions';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { SubmitButton } from '@/components/ui/SubmitButton';

// Quick "add a task / reminder" form. Reused on the agenda and on a lead's page
// (pass leadId to attach it to that lead).
//
// Every control carries a real (if visually hidden) label: a placeholder
// disappears the moment you type, and `title=` never appears on touch at all,
// so on a phone the datetime and type fields used to lose their identity as
// soon as the title was typed. (ui-guidelines §6)
export function AddTaskForm({ leadId, channelDefault }: { leadId?: string; channelDefault?: string }) {
  const idPrefix = leadId ? `task-${leadId}` : 'task-new';
  return (
    <form action={createTask} className="flex flex-wrap items-end gap-2">
      {leadId && <input type="hidden" name="leadId" value={leadId} />}
      <div className="flex-1 min-w-[12rem]">
        <Label htmlFor={`${idPrefix}-title`} className="sr-only">
          Task
        </Label>
        <Input
          id={`${idPrefix}-title`}
          name="title"
          required
          placeholder={leadId ? 'Add a task for this lead…' : 'Add a task or reminder…'}
        />
      </div>
      <div>
        <Label htmlFor={`${idPrefix}-due`} className="sr-only">
          When to do it (optional)
        </Label>
        <Input
          id={`${idPrefix}-due`}
          type="datetime-local"
          name="dueAt"
          className="w-auto text-sm"
        />
      </div>
      <div>
        <Label htmlFor={`${idPrefix}-channel`} className="sr-only">
          Type (optional)
        </Label>
        <Select
          id={`${idPrefix}-channel`}
          name="channel"
          defaultValue={channelDefault ?? ''}
          className="w-auto text-sm"
        >
          <option value="">— type —</option>
          <option value="call">📞 Call</option>
          <option value="email">✉ Email</option>
          <option value="visit">📍 Visit</option>
          <option value="linkedin">LinkedIn</option>
          <option value="instagram">Instagram</option>
          <option value="whatsapp">WhatsApp</option>
          <option value="other">• Other</option>
        </Select>
      </div>
      <SubmitButton pendingLabel="Adding…">Add task</SubmitButton>
    </form>
  );
}
