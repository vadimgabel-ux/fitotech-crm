import { prisma } from '@/lib/prisma';
import { OFFICE_TASK_WHERE } from '@/lib/task-scope';
import { LIST_SELECT, toListTask } from './list-data';
import {
  deleteTask,
  getTaskDetail,
  linkTaskContact,
  quickCreateTask,
  reorderTasks,
  searchContactsForTask,
  setTaskDone,
  setTaskParent,
  unlinkTaskContact,
  updateTask,
} from './list-actions';
import { TaskList } from './TaskList';

export const dynamic = 'force-dynamic';

// The list is the editor: this page only loads the tasks and hands them, with
// the server actions that save them, to <TaskList>. Views are `?view=today`,
// `?view=scheduled` and `?group=<id>`; no query is All. `?new=1` opens the add
// row, which is where /tasks/new lands.

const OPEN_CAP = 1000;
const DONE_SHOWN = 100;

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; group?: string; new?: string }>;
}) {
  const sp = await searchParams;

  const [groups, users, open, done, doneTotal] = await Promise.all([
    prisma.taskGroup.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true },
    }),
    prisma.user.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
    prisma.task.findMany({
      where: { ...OFFICE_TASK_WHERE, done: false },
      take: OPEN_CAP,
      select: LIST_SELECT,
    }),
    // Finished work stays out of the way but not out of reach: the most recent
    // ones, behind the "Completed" disclosure, with the true total beside it.
    prisma.task.findMany({
      where: { ...OFFICE_TASK_WHERE, done: true },
      orderBy: [{ doneAt: 'desc' }, { updatedAt: 'desc' }],
      take: DONE_SHOWN,
      select: LIST_SELECT,
    }),
    prisma.task.count({ where: { ...OFFICE_TASK_WHERE, done: true } }),
  ]);

  const initialView = sp.group ? `g:${sp.group}` : sp.view === 'today' || sp.view === 'scheduled' ? sp.view : 'all';

  return (
    <TaskList
      api={{
        create: quickCreateTask,
        update: updateTask,
        setDone: setTaskDone,
        setParent: setTaskParent,
        reorder: reorderTasks,
        remove: deleteTask,
        detail: getTaskDetail,
        searchContacts: searchContactsForTask,
        link: linkTaskContact,
        unlink: unlinkTaskContact,
      }}
      tasks={[...open, ...done].map(toListTask)}
      doneTotal={doneTotal}
      groups={groups}
      users={users}
      nowIso={new Date().toISOString()}
      initialView={initialView}
      startDrafting={sp.new === '1'}
    />
  );
}
