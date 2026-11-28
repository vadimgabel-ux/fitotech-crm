'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { groupByKey, groupFor, sectionIsCurrent, visibleSections } from '@/lib/nav';

// The second level, on both phone and desk: the sections of the group you are
// in, and nothing from any other group.
//
// This is what the flat twelve-item bar could not do. "Harvest" used to sit
// beside "Invoices" as an equal; here it sits beside Measurements and
// Cartridges, under Grow, and the three of them are visibly one place. A group
// with one section (Today on its own, Library) draws no bar at all — an empty
// row of one tab is furniture.

export function SectionNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const key = groupFor(pathname);
  if (!key) return null;

  const sections = visibleSections(groupByKey(key), isAdmin);
  if (sections.length < 2) return null;

  return (
    <div className="border-t border-gray-200/70 bg-white/60 no-print">
      <nav
        aria-label={`${groupByKey(key).label} sections`}
        className="max-w-6xl mx-auto flex gap-1 overflow-x-auto px-3 sm:px-5"
      >
        {sections.map((s) => {
          const isCurrent = sectionIsCurrent(s.href, pathname);
          return (
            <Link
              key={s.href}
              href={s.href}
              aria-current={isCurrent ? 'page' : undefined}
              className={cn(
                'relative inline-flex min-h-11 shrink-0 items-center px-3 text-sm whitespace-nowrap',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500',
                isCurrent ? 'font-semibold text-brand-700' : 'text-gray-600 hover:text-brand-700',
              )}
            >
              {s.label}
              {isCurrent && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand-700"
                />
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
