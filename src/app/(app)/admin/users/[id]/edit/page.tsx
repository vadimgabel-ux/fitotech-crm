import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { UserForm } from '../../UserForm';
import { ToggleActiveButton } from '../../ToggleActiveButton';

export const dynamic = 'force-dynamic';

export default async function EditUserPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) notFound();

  const isSelf = user.id === admin.id;

  return (
    <div className="max-w-md mx-auto">
      <PageHeader
        title={user.name}
        subtitle={user.active ? user.role : `${user.role} · inactive`}
        actions={!isSelf ? <ToggleActiveButton id={user.id} active={user.active} /> : null}
      />
      <Card>
        <CardBody>
          <UserForm
            initial={{ id: user.id, email: user.email, name: user.name, role: user.role }}
          />
        </CardBody>
      </Card>
    </div>
  );
}
