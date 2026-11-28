import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { ClientForm } from '../ClientForm';

export default function NewClientPage() {
  return (
    <div className="max-w-xl mx-auto">
      <PageHeader title="New client" subtitle="Company details for invoicing." />
      <Card>
        <CardBody>
          <ClientForm />
        </CardBody>
      </Card>
    </div>
  );
}
