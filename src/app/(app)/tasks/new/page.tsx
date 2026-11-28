import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { OFFICE_TASK_WHERE } from '@/lib/task-scope';
import { TaskForm } from '../TaskForm';

export const dynamic = 'force-dynamic';

export default async function NewTaskPage({
  searchParams,
}: {
  searchParams: Promise<{ parent?: string }>;
}) {
  const { parent } = await searchParams;

  const [groups, users, parentTask] = await Promise.all([
    prisma.taskGroup.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true },
    }),
    prisma.user.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
    parent
      ? prisma.task.findFirst({
          where: { id: parent, ...OFFICE_TASK_WHERE },
          select: { id: true, title: true },
        })
      : null,
  ]);

  if (parent && !parentTask) notFound();

  const backHref = parentTask ? `/tasks/${parentTask.id}` : '/tasks';

  return (
    <div className="max-w-md mx-auto">
      <Link
        href={backHref}
        className="inline-flex items-center min-h-11 -ml-1 px-1 text-sm text-neutral-500 hover:text-brand-700 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        ← {parentTask ? 'Back to the task' : 'Tasks'}
      </Link>
      <PageHeader title={parentTask ? 'New step' : 'New task'} />
      <Card>
        <CardBody>
          <TaskForm
            groups={groups}
            users={users}
            parentId={parentTask?.id}
            parentTitle={parentTask?.title}
            cancelHref={backHref}
          />
        </CardBody>
      </Card>
    </div>
  );
}
