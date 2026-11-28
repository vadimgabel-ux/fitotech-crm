'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { cn } from '@/lib/cn';

// Role-scoped nav items. Cartridges + Experiments are merged into one hub at
// /cartridges (Active / Inventory / Completed / Produce tabs). Marketing is
// admin-only — managers don't see it.
function buildItems(isAdmin: boolean) {
  const items: Array<{ href: string; label: string }> = [
    { href: '/dashboard', label: 'Overview' },
    { href: '/cartridges', label: 'Cartridges' },
    { href: '/harvest', label: 'Harvest' },
    { href: '/measurements', label: 'Measurements' },
  ];
  if (isAdmin) items.push({ href: '/marketing', label: 'Marketing' });
  items.push({ href: '/orders', label: 'Orders' });
  items.push({ href: '/invoices', label: 'Invoices' });
  // The office portal, moved in from the team hub. Tasks sits first of the
  // three because it is the one opened every day.
  items.push({ href: '/tasks', label: 'Tasks' });
  items.push({ href: '/contacts', label: 'Contacts' });
  items.push({ href: '/documents', label: 'Documents' });
  return items;
}

function GearIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

function MenuIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className={className}
    >
      <path d="M3 6h18M3 12h18M3 18h18" />
    </svg>
  );
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className={className}
    >
      <path d="M6 6l12 12M18 6l-12 12" />
    </svg>
  );
}

export function AppNav({ isAdmin, userName }: { isAdmin: boolean; userName: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ITEMS = buildItems(isAdmin);

  const isActive = (href: string) => {
    // Marketing groups the agenda/calendar (/marketing) + leads + channel workspaces (/leads/*).
    if (href === '/marketing') {
      return pathname.startsWith('/marketing') || pathname === '/leads' || pathname.startsWith('/leads/');
    }
    // Cartridges hub stays highlighted on the legacy /admin/cartridges* and
    // /admin/experiments* deep links (batch detail, journal edit).
    if (href === '/cartridges') {
      return pathname.startsWith('/cartridges')
        || pathname.startsWith('/admin/cartridges')
        || pathname.startsWith('/admin/experiments');
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const settingsActive = isActive('/admin');

  return (
    <>
      {/* Desktop. `min-w-0` plus an internal scroll: ten items do not fit at
          768 px, and a nav that pushes the page wider than the window gives
          every screen a horizontal scrollbar. It shrinks and scrolls itself
          instead; at 1280 px and up everything is visible at once. */}
      <nav className="hidden md:flex min-w-0 overflow-x-auto items-center gap-0.5 text-sm">
        {ITEMS.map((it) => (
          <Link
            key={it.href}
            href={it.href}
            aria-current={isActive(it.href) ? 'page' : undefined}
            className={cn(
              'inline-flex items-center min-h-11 px-3 rounded-lg motion-safe:transition-colors whitespace-nowrap',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
              isActive(it.href)
                ? 'text-brand-700 font-semibold bg-brand-50/60'
                : 'text-gray-600 hover:text-brand-700 hover:bg-brand-50/50',
            )}
          >
            {it.label}
          </Link>
        ))}
      </nav>

      {/* Right side actions (both layouts) */}
      <div className="ml-auto flex items-center gap-1">
        {isAdmin && (
          <Link
            href="/admin"
            aria-label="Settings"
            aria-current={settingsActive ? 'page' : undefined}
            className={cn(
              'items-center justify-center min-w-11 min-h-11 rounded-lg motion-safe:transition-colors hidden md:inline-flex',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
              settingsActive
                ? 'text-brand-700 bg-brand-50/60'
                : 'text-gray-500 hover:text-brand-700 hover:bg-brand-50/50',
            )}
          >
            <GearIcon className="w-5 h-5" />
          </Link>
        )}

        <Link
          href="/account"
          className={cn(
            'text-sm text-gray-600 hover:text-brand-700 hidden md:inline-flex items-center min-h-11 px-2 rounded-lg',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
          )}
        >
          {userName}
        </Link>

        {/* Mobile hamburger */}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className={cn(
            'md:hidden inline-flex items-center justify-center min-w-11 min-h-11 rounded-lg text-gray-700 hover:text-brand-700',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
          )}
        >
          <MenuIcon className="w-6 h-6" />
        </button>
      </div>

      {/* Mobile full-screen menu */}
      {open && (
        <div
          className="md:hidden fixed inset-0 bg-white z-[100] flex flex-col"
          style={{ height: '100dvh' }}
        >
          <div className="h-16 px-4 flex items-center justify-between border-b border-gray-200 shrink-0">
            <span className="font-display font-bold text-gray-900 text-lg">Menu</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className={cn(
                'inline-flex items-center justify-center min-w-11 min-h-11 rounded-lg text-gray-700 hover:text-gray-900',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
              )}
            >
              <CloseIcon className="w-7 h-7" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
            {ITEMS.map((it) => (
              <Link
                key={it.href}
                href={it.href}
                onClick={() => setOpen(false)}
                aria-current={isActive(it.href) ? 'page' : undefined}
                className={cn(
                  'block px-4 py-4 rounded-xl text-lg motion-safe:transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                  isActive(it.href)
                    ? 'text-brand-700 font-semibold bg-brand-50'
                    : 'text-gray-800 active:bg-gray-100',
                )}
              >
                {it.label}
              </Link>
            ))}
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className={cn(
                  'flex items-center gap-3 px-4 py-4 rounded-xl text-lg transition-colors mt-4 border-t border-gray-100 pt-6',
                  settingsActive ? 'text-brand-700 font-semibold' : 'text-gray-800',
                )}
              >
                <GearIcon className="w-5 h-5" /> Settings
              </Link>
            )}
          </nav>

          <div className="p-4 border-t border-gray-100 text-sm text-gray-600 shrink-0">
            <Link
              href="/account"
              onClick={() => setOpen(false)}
              className={cn(
                'flex items-center min-h-11 rounded-lg hover:text-brand-700',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
              )}
            >
              Signed in as <span className="font-medium">{userName}</span>
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
