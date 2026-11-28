const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function numToWords(n: number): string {
  if (n === 0) return 'Zero';
  if (n < 20) return ONES[n];
  if (n < 100) {
    const t = Math.floor(n / 10);
    const o = n % 10;
    return TENS[t] + (o ? '-' + ONES[o] : '');
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return ONES[h] + ' Hundred' + (r ? ' ' + numToWords(r) : '');
  }
  if (n < 1_000_000) {
    const th = Math.floor(n / 1000);
    const r = n % 1000;
    return numToWords(th) + ' Thousand' + (r ? ' ' + numToWords(r) : '');
  }
  if (n < 1_000_000_000) {
    const m = Math.floor(n / 1_000_000);
    const r = n % 1_000_000;
    return numToWords(m) + ' Million' + (r ? ' ' + numToWords(r) : '');
  }
  return String(n);
}

export function centsToWords(totalCents: number): string {
  const euros = Math.floor(totalCents / 100);
  const cents = totalCents % 100;
  const euroPart = `Euro ${numToWords(euros === 0 ? 0 : euros)}`;
  const centsPart = cents > 0 ? ` and ${numToWords(cents)} Cents` : '';
  return euroPart + centsPart;
}
