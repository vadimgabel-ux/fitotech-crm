import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { luxDateInputValue, luxTimePart } from '@/lib/date';
import { OFFICE_TASK_WHERE } from '@/lib/task-scope';
import { TaskForm } from '../../TaskForm';

export const dynamic = 'force-dynamic';

export default async function EditTaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const [task, groups, users] = await Promise.all([
    prisma.task.findFirst({
      where: { id, ...OFFICE_TASK_WHERE },
      select: {
        id: true,
        title: true,
        notes: true,
        dueAt: true,
        dueEndAt: true,
        allDay: true,
        groupId: true,
        assigneeId: true,
        priority: true,
        pinned: true,
        reminderMinutes: true,
        parentId: true,
      },
    }),
    prisma.taskGroup.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true },
    }),
    prisma.user.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
  ]);

  if (!task) notFound();

  // The date and time controls want Luxembourg wall-clock strings. An all-day
  // task hands back an empty time, so saving it again keeps it all-day rather
  // than pinning it to 00:00.
  const initial = {
    id: task.id,
    title: task.title,
    notes: task.notes,
    dueDate: task.dueAt ? luxDateInputValue(task.dueAt) : '',
    dueTime: task.dueAt && !task.allDay ? luxTimePart(task.dueAt) : '',
    dueEndDate: task.dueEndAt ? luxDateInputValue(task.dueEndAt) : '',
    dueEndTime: task.dueEndAt && !task.allDay ? luxTimePart(task.dueEndAt) : '',
    groupId: task.groupId,
    assigneeId: task.assigneeId,
    priority: task.priority,
    pinned: task.pinned,
    reminderMinutes: task.reminderMinutes,
    isSubtask: task.parentId !== null,
  };

  return (
    <div className="max-w-md mx-auto">
      <Link
        href={`/tasks/${task.id}`}
        className="inline-flex items-center min-h-11 -ml-1 px-1 text-sm text-neutral-500 hover:text-brand-700 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        ← Back to the task
      </Link>
      <PageHeader title="Edit task" />
      <Card>
        <CardBody>
          <TaskForm
            initial={initial}
            groups={groups}
            users={users}
            cancelHref={`/tasks/${task.id}`}
          />
        </CardBody>
      </Card>
    </div>
  );
}
