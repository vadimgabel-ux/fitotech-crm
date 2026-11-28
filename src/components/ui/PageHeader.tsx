import type { ReactNode } from 'react';

export function PageHeader({
  title,
  subtitle,
  actions,
  accent,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  accent?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-gray-900">
          {accent ? <span className="text-brand-800">{title}</span> : title}
        </h1>
        {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
