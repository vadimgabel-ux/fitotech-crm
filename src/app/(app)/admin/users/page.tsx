import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

export const dynamic = 'force-dynamic';

export default async function UsersPage() {
  await requireAdmin();

  const users = await prisma.user.findMany({
    orderBy: [{ active: 'desc' }, { name: 'asc' }],
  });

  return (
    <div>
      <PageHeader
        title="Users"
        actions={
          <Link href="/admin/users/new">
            <Button size="md">+ New user</Button>
          </Link>
        }
      />
      <Card className="overflow-hidden">
        <ul className="divide-y divide-neutral-200">
          {users.map((u) => (
            <li key={u.id}>
              <Link
                href={`/admin/users/${u.id}/edit`}
                className="block p-4 sm:p-5 hover:bg-neutral-50"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium text-neutral-900">{u.name}</span>
                  <span className="text-xs uppercase tracking-wide text-neutral-500">
                    {u.role} {!u.active && '· inactive'}
                  </span>
                </div>
                <div className="mt-0.5 text-sm text-neutral-500">{u.email}</div>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
