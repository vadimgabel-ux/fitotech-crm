// File sizes, formatted the way the rest of the app formats numbers: en-IE,
// one decimal, explicit unit (ui-guidelines §10). Decimal units, not binary —
// "3.1 MB" is what the operating system that produced the file calls it.
export function fmtFileSize(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1000) return `${bytes} B`;
  const units = ['kB', 'MB', 'GB'] as const;
  let value = bytes / 1000;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return `${value.toLocaleString('en-IE', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} ${units[unit]}`;
}
