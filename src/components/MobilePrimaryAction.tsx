import Link from 'next/link';
import { Button } from '@/components/ui/Button';

// The one thing to do on this screen, on a phone, where the thumb already is.
//
// Every list page used to hand-roll this bar, and each one pinned it to
// `bottom-0` — which is now where the tab bar lives. One component owns the
// offset, so the two can never overlap again, and it ships its own spacer so
// the last row of a list is never hidden underneath it.
//
// On the desk the same action is the primary button in `PageHeader actions`,
// which is where the eye already is after reading the title (§4).

/** Height of the bar plus its padding — kept with the bar that defines it. */
const BAR_SPACE = 'h-[4.75rem]';

/** Bottom tab bar: 3.5 rem plus whatever the phone reserves below it. */
const ABOVE_TABS = 'bottom-[calc(3.5rem+env(safe-area-inset-bottom))]';

export function MobilePrimaryAction({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <>
      <div aria-hidden="true" className={`md:hidden ${BAR_SPACE}`} />
      <div
        className={`md:hidden fixed inset-x-0 ${ABOVE_TABS} z-30 border-t border-gray-200 bg-white/95 px-4 py-3 backdrop-blur-xl no-print`}
      >
        <Link href={href} className="block">
          <Button size="lg" className="w-full">
            {label}
          </Button>
        </Link>
      </div>
    </>
  );
}

/**
 * The same slot, for a screen whose primary action is not a link — a row of
 * quick actions, a form. Children are rendered inside the bar.
 */
export function MobileActionBar({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div aria-hidden="true" className={`md:hidden ${BAR_SPACE}`} />
      <div
        className={`md:hidden fixed inset-x-0 ${ABOVE_TABS} z-30 border-t border-gray-200 bg-white/95 px-4 py-3 backdrop-blur-xl no-print`}
      >
        {children}
      </div>
    </>
  );
}
