import { requireAdmin } from '@/lib/session';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { UserForm } from '../UserForm';

export default async function NewUserPage() {
  await requireAdmin();
  return (
    <div className="max-w-md mx-auto">
      <PageHeader title="New user" />
      <Card>
        <CardBody>
          <UserForm />
        </CardBody>
      </Card>
    </div>
  );
}
