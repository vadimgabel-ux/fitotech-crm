import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

// The root 404. Reached by a mistyped URL or a link to something that has been
// deleted — say so plainly and offer the two places worth going. (§7)
export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <Card className="p-8 sm:p-10 text-center max-w-lg mx-auto">
        <p className="font-display text-lg font-semibold text-gray-900">Page not found</p>
        <p className="mt-2 text-sm text-gray-700 max-w-prose mx-auto">
          That address isn&apos;t part of the CRM — it may have been a link to something that has
          since been deleted.
        </p>
        <div className="mt-6 flex flex-wrap gap-2 justify-center">
          <Link href="/dashboard">
            <Button>Go to the dashboard</Button>
          </Link>
          <Link href="/cartridges">
            <Button variant="secondary">Cartridges</Button>
          </Link>
        </div>
      </Card>
    </main>
  );
}
