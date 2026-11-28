// ─────────────────────────────────────────────────────────────────────────────
// Import the team hub (Express + SQLite) into the CRM.
//
// The hub held the company's tasks, contacts and documents; this moves them
// into Postgres so there is one office portal instead of two. It reads the JSON
// export in prisma/.hub-import/ (one file per hub table) and writes Task,
// TaskGroup, TaskContact, TaskComment, TaskAttachment, Contact and Document.
//
//   npx tsx prisma/import-hub.ts [--dry-run] [<directory>]
//
//   --dry-run   read, resolve and report, write nothing at all.
//   <directory> where the JSON files are. Defaults to $HUB_IMPORT_DIR, then
//               prisma/.hub-import next to this script.
//
// Idempotent. Every row is keyed on a `sourceKey` of the form
// "hub:<table>:<the hub's own row id>", and written with an upsert on that key,
// so a second run changes nothing and a third run changes nothing either. The
// hub's primary keys are the only natural key in this data that is both total
// and stable: `tasks.source_key` is empty on 31 of 32 rows, titles repeat
// ("Expo: …"), two of fifty contacts have no e-mail at all, and an e-mail or a
// title can be corrected on either side — which would make a corrected row
// import a second time as a duplicate.
//
// What it will NOT do:
//   • invent a User. The hub's two accounts are matched to CRM users by e-mail;
//     an unmatched one leaves assigneeId / createdById / authorId null.
//   • move the upload directory. `stored`, `filename`, `mime` and `size` come
//     across so the files can be attached later; the bytes stay on the hub.
//   • touch an outreach task. Everything written here carries a non-null
//     `source`, which is what keeps it out of the marketing agenda
//     (src/lib/task-scope.ts).
// ─────────────────────────────────────────────────────────────────────────────

import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PrismaClient, type Prisma } from '@prisma/client';

const prisma = new PrismaClient();

// ── The hub's row shapes ─────────────────────────────────────────────

type HubUser = { id: number; email: string | null; name: string | null; created_at: string };

type HubGroup = {
  id: number;
  name: string;
  sort_order: number | null;
  created_by: number | null;
  created_at: string;
};

type HubTask = {
  id: number;
  title: string;
  notes: string | null;
  due_date: string | null;
  due_time: string | null;
  status: string | null; // 'open' | 'done'
  priority: number | null;
  assignee_id: number | null;
  created_by: number | null;
  source: string | null;
  source_key: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string | null;
  parent_id: number | null;
  group_id: number | null;
  pinned: number | null;
  sort_order: number | null;
  due_end_date: string | null;
  due_end_time: string | null;
  all_day: number | null;
  recur: string | null;
  recur_until: string | null;
  reminder_min: number | string | null;
  color: string | null;
};

type HubContact = {
  id: number;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  role: string | null;
  note: string | null;
  lang: string | null;
  owner: string | null;
  event_tag: string | null;
  notice: string | null;
  ip: string | null;
  mailed: number | null;
  task_id: number | null;
  created_at: string;
  source: string | null;
  photo: string | null;
};

type HubDoc = {
  id: number;
  title: string;
  description: string | null;
  kind: string | null;
  url: string | null;
  filename: string | null;
  mime: string | null;
  size: number | null;
  stored: string | null;
  created_by: number | null;
  created_at: string;
  updated_at: string | null;
};

type HubTaskContact = { task_id: number; contact_id: number; created_at: string | null };

type HubComment = {
  id: number;
  task_id: number;
  user_id: number | null;
  body: string;
  created_at: string;
};

type HubAttachment = {
  id: number;
  task_id: number;
  filename: string;
  mime: string | null;
  size: number | null;
  stored: string | null;
  uploaded_by: number | null;
  created_at: string;
};

// ── Parsing ──────────────────────────────────────────────────────────

/**
 * The hub wrote two different timestamp shapes into SQLite: "2026-11-17
 * 20:59:35" (SQLite's CURRENT_TIMESTAMP, which is UTC) and a full ISO string
 * with a Z. Both are instants, so both are read as UTC — the only trap would be
 * reading the first shape as local time, which would move every createdAt by an
 * hour or two.
 */
function parseHubTimestamp(raw: string | null | undefined): Date | null {
  const s = (raw ?? '').trim();
  if (!s) return null;
  const iso = /[TZ]|[+-]\d{2}:\d{2}$/.test(s) ? s : `${s.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

const asBool = (v: number | boolean | null | undefined) => v === 1 || v === true;

const asInt = (v: number | string | null | undefined): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
};

const trimToNull = (v: string | null | undefined) => {
  const s = (v ?? '').trim();
  return s.length ? s : null;
};

// ── Luxembourg wall clock → instant ──────────────────────────────────
//
// The hub stored `due_date` and `due_time` as separate strings, typed into a
// browser in Luxembourg. `new Date('2026-11-25T09:00')` would read them in the
// importing machine's zone, so every due date would land an hour or two out.
// (Deliberately duplicated from src/lib/date.ts rather than imported: a
// prisma/ script must run under plain tsx without Next's module aliases.)

const LUX_TZ = 'Europe/Luxembourg';

function luxOffsetMs(at: Date): number {
  const label = new Intl.DateTimeFormat('en-US', {
    timeZone: LUX_TZ,
    timeZoneName: 'longOffset',
  }).format(at);
  const m = label.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!m) return 0;
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 3_600_000 + Number(m[3]) * 60_000);
}

function luxWallClockToInstant(date: string | null, time: string | null): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec((date ?? '').trim());
  if (!d) return null;
  const t = /^(\d{1,2}):(\d{2})/.exec((time ?? '').trim());
  const naive = Date.UTC(
    Number(d[1]),
    Number(d[2]) - 1,
    Number(d[3]),
    t ? Number(t[1]) : 0,
    t ? Number(t[2]) : 0,
  );
  const first = new Date(naive - luxOffsetMs(new Date(naive)));
  return new Date(naive - luxOffsetMs(first));
}

// ── Reporting ────────────────────────────────────────────────────────

type Tally = { read: number; created: number; updated: number; skipped: number };
const tally = (): Tally => ({ read: 0, created: 0, updated: 0, skipped: 0 });

const report: Record<string, Tally> = {
  groups: tally(),
  tasks: tally(),
  contacts: tally(),
  documents: tally(),
  'task↔contact links': tally(),
  comments: tally(),
  attachments: tally(),
};

const notes: string[] = [];

// ── Main ─────────────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const dirArg = args.find((a) => !a.startsWith('--'));
  const dir = resolve(dirArg ?? process.env.HUB_IMPORT_DIR ?? join(__dirname, '.hub-import'));

  if (!existsSync(dir)) {
    throw new Error(
      `No hub export at ${dir}. Pass the directory as an argument or set HUB_IMPORT_DIR.`,
    );
  }

  const read = <T>(file: string): T[] => {
    const path = join(dir, file);
    if (!existsSync(path)) {
      notes.push(`${file} is not in the export — nothing imported from it.`);
      return [];
    }
    const parsed = JSON.parse(readFileSync(path, 'utf8'));
    if (!Array.isArray(parsed)) throw new Error(`${file} is not a JSON array.`);
    return parsed as T[];
  };

  const hubUsers = read<HubUser>('c_users.json');
  const hubGroups = read<HubGroup>('c_groups.json');
  const hubTasks = read<HubTask>('c_tasks.json');
  const hubContacts = read<HubContact>('c_contacts.json');
  const hubDocs = read<HubDoc>('c_docs.json');
  const hubLinks = read<HubTaskContact>('c_tc.json');
  const hubComments = read<HubComment>('c_comments.json');
  const hubAttachments = read<HubAttachment>('c_att.json');

  console.log(`Hub export: ${dir}`);
  console.log(dryRun ? 'Mode: dry run — nothing will be written.\n' : 'Mode: writing.\n');

  // ── Users: match on e-mail, never create ───────────────────────────
  //
  // HUB_USER_EMAIL_MAP exists because the hub and the CRM were set up at
  // different times with different addresses for the same person
  // ("admin@fitotech.lu" vs "i@fitotech.lu"). It aliases a hub address onto a
  // CRM one that must already exist; it cannot conjure a user.
  //   HUB_USER_EMAIL_MAP="admin@fitotech.lu=i@fitotech.lu,a@x=b@y"
  const aliases = new Map<string, string>();
  for (const pair of (process.env.HUB_USER_EMAIL_MAP ?? '').split(',')) {
    const [from, to] = pair.split('=').map((s) => s.trim().toLowerCase());
    if (from && to) aliases.set(from, to);
  }

  const crmUsers = await prisma.user.findMany({ select: { id: true, email: true, name: true } });
  const crmByEmail = new Map(crmUsers.map((u) => [u.email.toLowerCase(), u]));

  const userIdByHubId = new Map<number, string>();
  for (const hu of hubUsers) {
    const hubEmail = (hu.email ?? '').trim().toLowerCase();
    const lookup = aliases.get(hubEmail) ?? hubEmail;
    const match = lookup ? crmByEmail.get(lookup) : undefined;
    if (match) {
      userIdByHubId.set(hu.id, match.id);
      notes.push(
        `hub user ${hu.id} <${hubEmail}> → CRM user ${match.name} <${match.email}>` +
          (lookup !== hubEmail ? ' (via HUB_USER_EMAIL_MAP)' : ''),
      );
    } else {
      notes.push(
        `hub user ${hu.id} <${hubEmail || 'no address'}> has no CRM account — ` +
          'assignee / author left empty rather than inventing one.',
      );
    }
  }
  const userFor = (hubId: number | null | undefined) =>
    hubId == null ? null : userIdByHubId.get(hubId) ?? null;

  // ── Groups ─────────────────────────────────────────────────────────

  const groupIdByHubId = new Map<number, string>();
  for (const g of hubGroups) {
    report.groups.read += 1;
    const sourceKey = `hub:group:${g.id}`;
    const data = {
      name: g.name.trim() || `Group ${g.id}`,
      sortOrder: asInt(g.sort_order) ?? 0,
      createdById: userFor(g.created_by),
      createdAt: parseHubTimestamp(g.created_at) ?? new Date(),
    };

    const existing = await prisma.taskGroup.findUnique({
      where: { sourceKey },
      select: { id: true },
    });
    if (dryRun) {
      if (existing) report.groups.updated += 1;
      else report.groups.created += 1;
      // A placeholder id so the rest of the dry run still resolves the task's
      // group, the links, the comments and the attachments, and reports what a
      // real run would do rather than "not in the export" for all of them.
      groupIdByHubId.set(g.id, existing?.id ?? `dry:group:${g.id}`);
      continue;
    }
    const row = await prisma.taskGroup.upsert({
      where: { sourceKey },
      // An existing row is left as the office left it. Re-importing must not
      // undo a rename somebody did in the CRM after the switch-over.
      update: {},
      create: { ...data, sourceKey },
      select: { id: true },
    });
    if (existing) report.groups.updated += 1;
    else report.groups.created += 1;
    groupIdByHubId.set(g.id, row.id);
  }

  // ── Tasks ──────────────────────────────────────────────────────────
  //
  // Parents before children, so `parentId` can be resolved in one pass:
  // a hub task's parent always has a lower id (the hub only ever created a
  // subtask under an existing task), but sorting makes that explicit rather
  // than assumed, and a forward reference is simply retried afterwards.

  const taskIdByHubId = new Map<number, string>();
  const ordered = [...hubTasks].sort((a, b) => a.id - b.id);
  const deferredParents: { hubId: number; parentHubId: number }[] = [];

  for (const t of ordered) {
    report.tasks.read += 1;
    const sourceKey = `hub:task:${t.id}`;

    // The hub's separate date and time columns become the one `dueAt` the
    // agenda and the calendar already sort on. No due_time (or an explicit
    // all_day) makes it an all-day task: `dueAt` is the start of that
    // Luxembourg day and `allDay` tells the UI to print the date alone, so
    // nothing ever shows a 00:00 nobody typed.
    const dueAt = luxWallClockToInstant(t.due_date, t.due_time);
    const allDay = asBool(t.all_day) || (!!t.due_date && !trimToNull(t.due_time));
    const dueEndAt = luxWallClockToInstant(t.due_end_date, t.due_end_time);
    const done = (t.status ?? '').trim().toLowerCase() === 'done';
    const completedAt = parseHubTimestamp(t.completed_at);

    const data: Prisma.TaskUncheckedCreateInput = {
      title: t.title.trim() || '(untitled)',
      notes: trimToNull(t.notes),
      dueAt,
      // The hub's status is mapped onto `done`; it is not stored twice.
      done,
      doneAt: done ? completedAt ?? parseHubTimestamp(t.updated_at) : null,
      channel: null, // an outreach concept; hub tasks have none
      leadId: null,
      createdById: userFor(t.created_by),
      source: trimToNull(t.source) ?? 'hub',
      sourceKey,
      groupId: t.group_id == null ? null : groupIdByHubId.get(t.group_id) ?? null,
      assigneeId: userFor(t.assignee_id),
      priority: asInt(t.priority) ?? 0,
      pinned: asBool(t.pinned),
      sortOrder: asInt(t.sort_order) ?? 0,
      dueEndAt,
      allDay,
      recur: trimToNull(t.recur),
      recurUntil: parseHubTimestamp(t.recur_until),
      reminderMinutes: asInt(t.reminder_min),
      color: trimToNull(t.color),
      createdAt: parseHubTimestamp(t.created_at) ?? new Date(),
      updatedAt: parseHubTimestamp(t.updated_at) ?? parseHubTimestamp(t.created_at) ?? new Date(),
    };

    if (t.parent_id != null) {
      const parent = taskIdByHubId.get(t.parent_id);
      if (parent) data.parentId = parent;
      else deferredParents.push({ hubId: t.id, parentHubId: t.parent_id });
    }

    const existing = await prisma.task.findUnique({ where: { sourceKey }, select: { id: true } });
    if (dryRun) {
      if (existing) report.tasks.updated += 1;
      else report.tasks.created += 1;
      taskIdByHubId.set(t.id, existing?.id ?? `dry:task:${t.id}`);
      continue;
    }
    const row = await prisma.task.upsert({
      where: { sourceKey },
      update: {}, // already imported — leave whatever the office has done to it
      create: data,
      select: { id: true },
    });
    if (existing) report.tasks.updated += 1;
    else report.tasks.created += 1;
    taskIdByHubId.set(t.id, row.id);
  }

  // Any parent that was still unknown when its child was written.
  for (const { hubId, parentHubId } of deferredParents) {
    const childId = taskIdByHubId.get(hubId);
    const parentId = taskIdByHubId.get(parentHubId);
    if (!childId || !parentId) {
      notes.push(`task ${hubId} points at parent ${parentHubId}, which is not in the export.`);
      continue;
    }
    if (!dryRun) await prisma.task.update({ where: { id: childId }, data: { parentId } });
  }

  // ── Contacts ───────────────────────────────────────────────────────

  const contactIdByHubId = new Map<number, string>();
  for (const c of hubContacts) {
    report.contacts.read += 1;
    const sourceKey = `hub:contact:${c.id}`;
    const data: Prisma.ContactUncheckedCreateInput = {
      name: c.name.trim() || '(no name)',
      company: trimToNull(c.company),
      email: trimToNull(c.email)?.toLowerCase() ?? null,
      phone: trimToNull(c.phone),
      role: trimToNull(c.role),
      note: trimToNull(c.note),
      lang: trimToNull(c.lang) ?? 'en',
      owner: trimToNull(c.owner),
      // Consent, carried across byte for byte. It decides whether this person
      // may be e-mailed, so it is never normalised, shortened or merged into
      // `note`.
      notice: c.notice ?? null,
      mailed: asBool(c.mailed),
      eventTag: trimToNull(c.event_tag),
      source: trimToNull(c.source),
      photo: trimToNull(c.photo),
      clientIp: trimToNull(c.ip),
      // A Contact is not a Lead. The column exists so one can be pointed at a
      // lead later, by hand; the import points none of them anywhere.
      leadId: null,
      sourceKey,
      createdAt: parseHubTimestamp(c.created_at) ?? new Date(),
      updatedAt: parseHubTimestamp(c.created_at) ?? new Date(),
    };

    const existing = await prisma.contact.findUnique({
      where: { sourceKey },
      select: { id: true },
    });
    if (dryRun) {
      if (existing) report.contacts.updated += 1;
      else report.contacts.created += 1;
      contactIdByHubId.set(c.id, existing?.id ?? `dry:contact:${c.id}`);
      continue;
    }
    const row = await prisma.contact.upsert({
      where: { sourceKey },
      update: {},
      create: data,
      select: { id: true },
    });
    if (existing) report.contacts.updated += 1;
    else report.contacts.created += 1;
    contactIdByHubId.set(c.id, row.id);
  }

  // ── task ↔ contact ─────────────────────────────────────────────────
  //
  // From c_tc.json, plus `contacts.task_id`, which the hub set on a contact
  // created from a card together with its follow-up task. The two overlap, and
  // the composite primary key makes the overlap harmless.

  const wantedLinks = new Map<string, { taskId: string; contactId: string; createdAt: Date }>();
  const addLink = (hubTaskId: number, hubContactId: number, at: string | null) => {
    const taskId = taskIdByHubId.get(hubTaskId);
    const contactId = contactIdByHubId.get(hubContactId);
    if (!taskId || !contactId) {
      notes.push(
        `link task ${hubTaskId} ↔ contact ${hubContactId} skipped — ` +
          `${!taskId ? 'task' : 'contact'} is not in the export.`,
      );
      return;
    }
    const key = `${taskId}|${contactId}`;
    if (!wantedLinks.has(key)) {
      wantedLinks.set(key, { taskId, contactId, createdAt: parseHubTimestamp(at) ?? new Date() });
    }
  };

  for (const l of hubLinks) {
    report['task↔contact links'].read += 1;
    addLink(l.task_id, l.contact_id, l.created_at);
  }
  for (const c of hubContacts) {
    if (c.task_id != null) addLink(c.task_id, c.id, c.created_at);
  }

  for (const link of wantedLinks.values()) {
    if (dryRun) {
      // In a dry run nothing above was written, so there is nothing to collide
      // with; count every resolved pair as new.
      report['task↔contact links'].created += 1;
      continue;
    }
    const existing = await prisma.taskContact.findUnique({
      where: { taskId_contactId: { taskId: link.taskId, contactId: link.contactId } },
      select: { taskId: true },
    });
    if (existing) {
      report['task↔contact links'].updated += 1;
      continue;
    }
    await prisma.taskContact.create({ data: link });
    report['task↔contact links'].created += 1;
  }

  // ── Comments ───────────────────────────────────────────────────────

  for (const cm of hubComments) {
    report.comments.read += 1;
    const sourceKey = `hub:comment:${cm.id}`;
    const taskId = taskIdByHubId.get(cm.task_id);
    if (!taskId) {
      report.comments.skipped += 1;
      notes.push(`comment ${cm.id} skipped — its task ${cm.task_id} is not in the export.`);
      continue;
    }
    const existing = await prisma.taskComment.findUnique({
      where: { sourceKey },
      select: { id: true },
    });
    if (dryRun) {
      if (existing) report.comments.updated += 1;
      else report.comments.created += 1;
      continue;
    }
    await prisma.taskComment.upsert({
      where: { sourceKey },
      update: {},
      create: {
        taskId,
        body: cm.body,
        authorId: userFor(cm.user_id),
        sourceKey,
        createdAt: parseHubTimestamp(cm.created_at) ?? new Date(),
        updatedAt: parseHubTimestamp(cm.created_at) ?? new Date(),
      },
    });
    if (existing) report.comments.updated += 1;
    else report.comments.created += 1;
  }

  // ── Attachments ────────────────────────────────────────────────────
  //
  // The reference only. The 12 files themselves (18 MB) stay on the hub's disk
  // until somebody sets up storage on the server — `stored` is the name they
  // will be found under.

  for (const a of hubAttachments) {
    report.attachments.read += 1;
    const sourceKey = `hub:attachment:${a.id}`;
    const taskId = taskIdByHubId.get(a.task_id);
    if (!taskId) {
      report.attachments.skipped += 1;
      notes.push(`attachment ${a.id} skipped — its task ${a.task_id} is not in the export.`);
      continue;
    }
    const existing = await prisma.taskAttachment.findUnique({
      where: { sourceKey },
      select: { id: true },
    });
    if (dryRun) {
      if (existing) report.attachments.updated += 1;
      else report.attachments.created += 1;
      continue;
    }
    await prisma.taskAttachment.upsert({
      where: { sourceKey },
      update: {},
      create: {
        taskId,
        filename: a.filename,
        mime: trimToNull(a.mime),
        size: asInt(a.size),
        stored: trimToNull(a.stored),
        uploadedById: userFor(a.uploaded_by),
        sourceKey,
        createdAt: parseHubTimestamp(a.created_at) ?? new Date(),
      },
    });
    if (existing) report.attachments.updated += 1;
    else report.attachments.created += 1;
  }

  // ── Documents ──────────────────────────────────────────────────────

  for (const d of hubDocs) {
    report.documents.read += 1;
    const sourceKey = `hub:doc:${d.id}`;
    const existing = await prisma.document.findUnique({
      where: { sourceKey },
      select: { id: true },
    });
    if (dryRun) {
      if (existing) report.documents.updated += 1;
      else report.documents.created += 1;
      continue;
    }
    await prisma.document.upsert({
      where: { sourceKey },
      update: {},
      create: {
        title: d.title.trim() || '(untitled)',
        description: trimToNull(d.description),
        kind: trimToNull(d.kind) ?? 'file',
        url: trimToNull(d.url),
        filename: trimToNull(d.filename),
        mime: trimToNull(d.mime),
        size: asInt(d.size),
        stored: trimToNull(d.stored),
        createdById: userFor(d.created_by),
        sourceKey,
        createdAt: parseHubTimestamp(d.created_at) ?? new Date(),
        updatedAt: parseHubTimestamp(d.updated_at) ?? parseHubTimestamp(d.created_at) ?? new Date(),
      },
    });
    if (existing) report.documents.updated += 1;
    else report.documents.created += 1;
  }

  // ── Summary ────────────────────────────────────────────────────────

  const line = (a: string, b: string, c: string, d: string, e: string) =>
    a.padEnd(22) + b.padStart(8) + c.padStart(11) + d.padStart(13) + e.padStart(10);

  console.log(line('table', 'in hub', 'imported', 'already in', 'skipped'));
  console.log('─'.repeat(64));
  for (const [name, t] of Object.entries(report)) {
    console.log(
      line(name, String(t.read), String(t.created), String(t.updated), String(t.skipped)),
    );
  }

  if (dryRun) {
    console.log('\nDry run: nothing was written. The “imported” column is what a real run would create.');
  }

  if (notes.length) {
    console.log('\nNotes');
    for (const n of notes) console.log(`  · ${n}`);
  }
}

main()
  .catch((e) => {
    console.error('\nImport failed — nothing further was written.');
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
