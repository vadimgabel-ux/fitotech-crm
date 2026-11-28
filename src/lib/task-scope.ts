import type { Prisma } from '@prisma/client';

// ─────────────────────────────────────────────────────────────────────
// One `Task` table, two products reading it.
//
// Marketing's agenda (/marketing/today) and calendar were built on this table
// first: an outreach task is a reminder tied to a lead and a channel, and it is
// scheduled alongside the planned e-mails and DMs. Then the team hub's own task list
// — 32 rows about an expo, business cards and badges — was folded in. Those two
// must not see each other: an office errand in the outreach agenda is noise
// that pushes a due follow-up off the first screen, and an outreach follow-up in
// the office list is a job nobody in the office can do.
//
// `Task.source` is the line between them, and it is the *only* line:
//
//   source IS NULL      → an outreach task. Every row that existed before the
//                         merge is one, and every row `leads/actions.ts` and the
//                         inbox poller still write is one, because they do not
//                         set `source`. Marketing's queries therefore keep
//                         behaving exactly as they did.
//   source IS NOT NULL  → an office task. Imported hub rows keep the hub's own
//                         value ("card", "migrated-event"); ones created in
//                         /tasks get OFFICE_TASK_SOURCE.
//
// Both halves import their filter from here, so the two can never drift apart
// into one query saying `source: null` and another `source: { not: 'hub' }`.
// ─────────────────────────────────────────────────────────────────────

/** `source` stamped on a task created in the office portal (/tasks). */
export const OFFICE_TASK_SOURCE = 'hub';

/** Matches only outreach tasks — what the marketing agenda and calendar read. */
export const MARKETING_TASK_WHERE = { source: null } satisfies Prisma.TaskWhereInput;

/** Matches only office tasks — what /tasks reads. */
export const OFFICE_TASK_WHERE = { source: { not: null } } satisfies Prisma.TaskWhereInput;
