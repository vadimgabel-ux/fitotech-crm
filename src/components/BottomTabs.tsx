'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { TAB_GROUPS, groupFor, type GroupKey } from '@/lib/nav';
import { MoreIcon, TAB_ICONS } from './NavIcons';

// The phone's first level: the thumb zone's destinations.
//
// It replaces a hamburger that hid twelve links behind two taps and told you
// nothing about where you were. A tab bar costs no taps, is always visible,
// and shows the current group without being opened — which is the whole of the
// "no structure" complaint, answered in 56 px.
//
// The tabs share the width evenly (five of them is 78 px each at 390) and are
// 56 px tall, so every target clears 44 px with room to spare, and the active
// one is marked three ways: a rule above it, the brand colour, and a semibold
// label.

type Tab = { key: GroupKey | 'more'; label: string; href: string };

const TABS: Tab[] = [
  ...TAB_GROUPS.map((g) => ({ key: g.key, label: g.label, href: g.href })),
  { key: 'more' as const, label: 'More', href: '/more' },
];

export function BottomTabs() {
  const pathname = usePathname();
  const current = groupFor(pathname);
  const tabKeys = TAB_GROUPS.map((g) => g.key);
  // Anything that is not a tab lives behind More — including /more itself and
  // the groups it leads to.
  const moreIsCurrent = pathname === '/more' || (current !== null && !tabKeys.includes(current));

  return (
    <nav
      aria-label="Sections"
      className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] no-print"
    >
      <ul className="flex">
        {TABS.map((t) => {
          const isCurrent = t.key === 'more' ? moreIsCurrent : current === t.key;
          const Icon = t.key === 'more' ? MoreIcon : TAB_ICONS[t.key];
          return (
            <li key={t.key} className="flex-1">
              <Link
                href={t.href}
                aria-current={isCurrent ? 'page' : undefined}
                className={cn(
                  'relative flex h-14 flex-col items-center justify-center gap-0.5',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500',
                  isCurrent ? 'text-brand-700' : 'text-gray-600 active:bg-gray-50',
                )}
              >
                {isCurrent && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-brand-700"
                  />
                )}
                <Icon className="h-6 w-6" />
                <span className={cn('text-xs leading-none', isCurrent && 'font-semibold')}>
                  {t.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
