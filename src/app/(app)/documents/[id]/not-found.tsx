import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export default function DocumentNotFound() {
  return (
    <Card className="p-8 sm:p-10 text-center max-w-lg mx-auto">
      <p className="font-medium text-neutral-900">No such document</p>
      <p className="mt-2 text-sm text-neutral-600 max-w-prose mx-auto">
        This record is not on the shelf any more — it may have been deleted.
      </p>
      <div className="mt-6">
        <Link href="/documents">
          <Button>Back to documents</Button>
        </Link>
      </div>
    </Card>
  );
}
