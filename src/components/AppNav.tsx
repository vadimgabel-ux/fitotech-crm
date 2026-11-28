'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { groupByKey, groupFor, visibleGroups } from '@/lib/nav';

// The first level on the desk: seven groups, not twelve sections.
//
// On a phone this bar is not rendered at all — `BottomTabs` is the first level
// there, because a destination you reach with your thumb beats one you reach
// by opening a menu. What the phone keeps from this component is the one line
// naming the group you are in, so a screen is never just a title with no
// context above it.

export function AppNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const currentKey = groupFor(pathname);
  const groups = visibleGroups(isAdmin);

  return (
    <>
      {/* Phone: where you are, in words, beside the logo. */}
      {currentKey && (
        <span className="md:hidden truncate text-sm font-medium text-gray-500">
          {groupByKey(currentKey).label}
        </span>
      )}

      {/* Desk: the groups. Seven items fit at 1280; at 768 the row scrolls
          itself rather than widening the page. */}
      <nav
        aria-label="Main"
        className="hidden md:flex min-w-0 items-center gap-0.5 overflow-x-auto text-sm"
      >
        {groups.map((g) => {
          const isCurrent = currentKey === g.key;
          return (
            <Link
              key={g.key}
              href={g.href}
              aria-current={isCurrent ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-3 motion-safe:transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                isCurrent
                  ? 'bg-brand-50 font-semibold text-brand-700'
                  : 'text-gray-600 hover:bg-brand-50/50 hover:text-brand-700',
              )}
            >
              {g.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
