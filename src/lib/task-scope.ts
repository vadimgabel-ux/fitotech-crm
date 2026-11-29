import type { Prisma } from '@prisma/client';

// ─────────────────────────────────────────────────────────────────────
// One `Task` table, and which half of it the app shows.
//
// Marketing's agenda (/marketing/today) and calendar were built on this table
// first: an outreach task was a reminder tied to a lead and a channel,
// scheduled alongside the planned e-mails and DMs. Then the team hub's own task
// list — 32 rows about an expo, business cards and badges — was folded in, and
// `Task.source` was drawn as the line between the two so that neither showed
// the other's work.
//
// The outreach half is now gone (2026-11, with the cold campaign). Nothing
// writes a null `source` any more: every task the app creates is an office
// task, from /tasks or from a client, contact or lead page. The line stays
// because the rows do — a few hundred "Répondre à …" reminders the inbox
// poller wrote during the campaign still carry a null `source`, and the filter
// below is what keeps them out of the task list rather than letting them
// resurface as noise the day the campaign was removed to end.
//
//   source IS NULL      → campaign residue. In no list. Still in the table,
//                         still attached to its lead, deliberately not shown.
//   source IS NOT NULL  → a real task: "hub" when created in the app, "card" /
//                         "migrated-event" for rows imported from the hub.
//
// Every read and every write imports `OFFICE_TASK_WHERE` from here, so a task
// id typed into a URL cannot reach a campaign row through an action, and the
// screens cannot drift apart into one query saying `source: null` and another
// `source: { not: 'hub' }`.
// ─────────────────────────────────────────────────────────────────────

/** `source` stamped on every task the app creates. */
export const OFFICE_TASK_SOURCE = 'hub';

/** Matches the tasks the app shows and lets you edit — i.e. all but the residue. */
export const OFFICE_TASK_WHERE = { source: { not: null } } satisfies Prisma.TaskWhereInput;
