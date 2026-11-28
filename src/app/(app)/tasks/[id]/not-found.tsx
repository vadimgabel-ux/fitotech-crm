import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export default function TaskNotFound() {
  return (
    <Card className="p-8 sm:p-10 text-center max-w-lg mx-auto">
      <p className="font-medium text-neutral-900">No such task</p>
      <p className="mt-2 text-sm text-neutral-600 max-w-prose mx-auto">
        It was deleted, or the link points at an outreach task — those live in the marketing agenda,
        not here.
      </p>
      <div className="mt-6">
        <Link href="/tasks">
          <Button>Back to tasks</Button>
        </Link>
      </div>
    </Card>
  );
}
