'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';

const TABS = [
  { href: '/marketing/today', label: 'Today' },
  { href: '/marketing/calendar', label: 'Calendar' },
  { href: '/leads', label: 'Leads' },
] as const;

const CHANNEL_PAGES = ['/leads/linkedin', '/leads/instagram', '/leads/whatsapp'];

export function MarketingNav() {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === '/leads') {
      // Leads tab covers the list + any lead detail, but not the channel workspaces.
      const onChannel = CHANNEL_PAGES.some((c) => pathname.startsWith(c));
      return pathname === '/leads' || (pathname.startsWith('/leads/') && !onChannel);
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="flex items-center gap-1 mb-5 border-b border-neutral-200">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={cn(
            'px-3.5 py-2 text-sm font-medium -mb-px border-b-2 transition-colors',
            isActive(t.href)
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-neutral-500 hover:text-brand-600',
          )}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
