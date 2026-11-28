import { signOut } from '@/auth';
import { requireUser } from '@/lib/session';
import { AppNav } from '@/components/AppNav';
import { SectionNav } from '@/components/SectionNav';
import { BottomTabs } from '@/components/BottomTabs';
import { Brand } from '@/components/Brand';

// Two levels of navigation, expressed differently on the two devices:
//
//   Phone — a bottom tab bar with five destinations (BottomTabs), and the
//           group's sections in a scrollable row under the header.
//   Desk  — the seven groups in the header, the current group's sections in
//           the row under it.
//
// Both read the same structure from src/lib/nav.ts, so they cannot disagree
// about what is where, and Today is one tap away from everywhere.

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const isAdmin = user.role === 'ADMIN';

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50/40 via-white to-emerald-50/30">
      <header className="sticky top-0 z-40 glass no-print">
        <div className="max-w-6xl mx-auto px-4 h-14 md:h-16 flex items-center gap-3 md:gap-4">
          <Brand href="/today" />
          <AppNav isAdmin={isAdmin} />
          <form
            action={async () => {
              'use server';
              await signOut({ redirectTo: '/login' });
            }}
            className="hidden md:block ml-auto"
          >
            <button className="inline-flex items-center min-h-11 px-2 rounded-lg text-sm text-gray-600 hover:text-gray-900 motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
              Sign out
            </button>
          </form>
        </div>
        <SectionNav isAdmin={isAdmin} />
      </header>

      {/* The bottom padding clears the tab bar on a phone. A screen with a
          primary action adds its own spacer on top of this one. */}
      <main className="max-w-6xl mx-auto p-4 sm:p-6 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-6">
        {children}
      </main>

      <BottomTabs />
    </div>
  );
}
