import Link from 'next/link';
import Image from 'next/image';

export function Brand({ href = '/harvest' }: { href?: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 group min-h-11 min-w-11 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
    >
      <Image
        src="/images/logo.png"
        alt="Fitotech"
        width={36}
        height={36}
        className="w-9 h-9 object-contain"
        priority
      />
      <span className="font-display font-bold text-lg tracking-tight text-gray-900 hidden sm:inline">
        Fitotech
      </span>
    </Link>
  );
}
