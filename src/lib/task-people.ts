// ─────────────────────────────────────────────────────────────────────
// Who a task is for.
//
// A task can be attached to one client, one lead and any number of contacts.
// The hub's 31 imported task↔contact links were all there, the task page and
// the contact page both rendered them, and the owner still said he could not
// see them — because the *list* said "1 contact" and never a name. At a stand
// or in a van he reads the list, not each task, and "1 contact" answers a
// question nobody asks.
//
// So every place a task appears as a line prints one person's name. The rule,
// in one function, so the list, Today and the subtask list cannot drift apart:
//
//   1. The first linked contact, oldest link first.
//   2. Otherwise the lead — its venue if it has one, else the person's name.
//   3. Otherwise the client.
//
// A named human beats an organisation, because that is the name he recognises
// and because the hub's rows are all contacts; the venue is only a fallback for
// a task that has no contact on it. Anybody else on the task is a "+2" after
// the name and nothing more: a row of chips is a wall, not an answer, and it
// does not fit a 390 px screen.
// ─────────────────────────────────────────────────────────────────────

/** What a row needs selected to be able to name its person. */
export const TASK_PEOPLE_SELECT = {
  client: { select: { id: true, name: true } },
  lead: { select: { id: true, name: true, venue: true } },
  contacts: {
    orderBy: { createdAt: 'asc' },
    take: 1,
    select: { contact: { select: { id: true, name: true } } },
  },
} as const;

export type TaskPeopleData = {
  client: { id: string; name: string } | null;
  lead: { id: string; name: string; venue: string | null } | null;
  contacts: { contact: { id: string; name: string } }[];
  _count: { contacts: number };
};

export type TaskPerson = {
  /** The one name the row prints. */
  name: string;
  /** Where that name goes when tapped. */
  href: string;
  /** How many other people are on the task — 0 when there is nobody else. */
  others: number;
};

/** The person a task row names, or null when the task is for nobody in particular. */
export function taskPerson(task: TaskPeopleData): TaskPerson | null {
  const contactCount = task._count.contacts;
  const total = contactCount + (task.lead ? 1 : 0) + (task.client ? 1 : 0);
  if (total === 0) return null;

  const first = task.contacts[0]?.contact;
  const chosen = first
    ? { name: first.name, href: `/contacts/${first.id}` }
    : task.lead
      // A lead row is campaign residue now (the people moved into Contact in
      // November 2026). The few tasks still pointing at one belong to the
      // archive, which is where its name goes.
      ? { name: task.lead.venue || task.lead.name, href: `/admin/lead-archive/${task.lead.id}` }
      : { name: task.client!.name, href: `/clients/${task.client!.id}/edit` };

  return { ...chosen, others: total - 1 };
}
