import { signOut } from '@/auth';
import { requireUser } from '@/lib/session';
import { AppNav } from '@/components/AppNav';
import { Brand } from '@/components/Brand';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50/40 via-white to-emerald-50/30">
      <header className="sticky top-0 z-40 glass no-print">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-4">
          <Brand />
          <AppNav isAdmin={user.role === 'ADMIN'} userName={user.name} />
          <form
            action={async () => {
              'use server';
              await signOut({ redirectTo: '/login' });
            }}
            className="hidden md:block"
          >
            <button className="inline-flex items-center min-h-11 px-2 rounded-lg text-sm text-gray-600 hover:text-gray-900 motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main className="max-w-6xl mx-auto p-4 sm:p-6">{children}</main>
    </div>
  );
}
