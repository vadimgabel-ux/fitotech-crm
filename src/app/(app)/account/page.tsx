import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { requireUser } from '@/lib/session';
import { ChangePasswordForm } from './ChangePasswordForm';

export const dynamic = 'force-dynamic';

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  const user = await requireUser();
  const { ok } = await searchParams;

  return (
    <div className="max-w-md mx-auto">
      <PageHeader title="My account" subtitle={`${user.name} · ${user.email} · ${user.role}`} />

      <Card>
        <CardBody>
          <h2 className="font-display font-semibold text-gray-900 mb-4">Change password</h2>
          {ok && (
            <div className="mb-4 text-sm text-brand-700 bg-brand-50 border border-brand-200 rounded-lg p-3">
              Password updated.
            </div>
          )}
          <ChangePasswordForm />
        </CardBody>
      </Card>
    </div>
  );
}
