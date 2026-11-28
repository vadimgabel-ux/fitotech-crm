import Link from 'next/link';
import { signOut } from '@/auth';
import { requireUser } from '@/lib/session';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { LibraryIcon, OutreachIcon, PeopleIcon, SettingsIcon } from '@/components/NavIcons';

export const dynamic = 'force-dynamic';

// The fifth phone tab. Four of the seven groups earn a permanent place in the
// thumb row; the rest live here, named and described, one tap away.
//
// This is not the old hamburger. The hamburger held everything, including the
// screens used hourly, and said nothing about what any of it was.

type Row = {
  href: string;
  label: string;
  hint: string;
  Icon: (p: { className?: string }) => React.JSX.Element;
  adminOnly?: boolean;
};

const ROWS: Row[] = [
  {
    href: '/marketing/today',
    label: 'Outreach',
    hint: 'The agenda, the calendar and the channel queues',
    Icon: OutreachIcon,
    adminOnly: true,
  },
  {
    href: '/documents',
    label: 'Library',
    hint: 'Brochures, price lists and shared links',
    Icon: LibraryIcon,
  },
  {
    href: '/admin',
    label: 'Settings',
    hint: 'Company, users, products, catalogue',
    Icon: SettingsIcon,
    adminOnly: true,
  },
  {
    href: '/account',
    label: 'Account',
    hint: 'Your name and your password',
    Icon: PeopleIcon,
  },
];

export default async function MorePage() {
  const user = await requireUser();
  const rows = ROWS.filter((r) => user.role === 'ADMIN' || !r.adminOnly);

  return (
    <div>
      <PageHeader title="More" />

      <Card className="overflow-hidden">
        <ul className="divide-y divide-gray-100">
          {rows.map(({ href, label, hint, Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex min-h-[3.5rem] items-center gap-4 p-4 active:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 sm:px-6"
              >
                <Icon className="h-6 w-6 shrink-0 text-gray-500" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium text-gray-900">{label}</span>
                  <span className="block text-xs text-gray-500">{hint}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600">
          Signed in as <span className="font-medium text-gray-900">{user.name}</span>
        </p>
        <form
          action={async () => {
            'use server';
            await signOut({ redirectTo: '/login' });
          }}
        >
          <button className="inline-flex min-h-11 items-center rounded-full border border-gray-200 bg-white px-5 text-[15px] font-semibold text-gray-700 hover:border-brand-400 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
