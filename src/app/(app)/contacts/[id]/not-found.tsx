import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export default function ContactNotFound() {
  return (
    <Card className="p-8 sm:p-10 text-center max-w-lg mx-auto">
      <p className="font-medium text-neutral-900">No such contact</p>
      <p className="mt-2 text-sm text-neutral-600 max-w-prose mx-auto">
        This person is not in the contact book — they may have been deleted. Search by name,
        company or e-mail to find them under another entry.
      </p>
      <div className="mt-6">
        <Link href="/contacts">
          <Button>Back to contacts</Button>
        </Link>
      </div>
    </Card>
  );
}
