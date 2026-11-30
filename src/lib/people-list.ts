// The mechanics the People lists share: how a name is filed under a letter,
// how names are collated, how a phone number becomes a dialable link, and the
// one class that says "this is a link" without a hover.
//
// Leads, Suppliers and Office are three lists of people with three different
// queries behind them (two kinds of Contact, and User). They are the same list
// to look at, so the parts that decide what it looks like live here and not
// three times over.

/**
 * The heading letter for a name: the first letter without its accent, or "#"
 * for anything that is not A–Z (digits, symbols, other scripts). Headings are
 * cut wherever the letter changes between neighbours, so they are right under
 * either direction and whatever order the database collates in.
 */
export function letterOf(name: string): string {
  const c = name.trim().normalize('NFD').replace(/[̀-ͯ]/g, '').charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : '#';
}

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

/**
 * Names in the order people read an alphabet: accents and case ignored, A–Z
 * first, everything else together under "#" at the end. The database collates
 * in "C" (every capital before every lower-case name, "Sébastien" after
 * "Svend"), which would split the letter headings.
 */
export function sortByName<T extends { name: string }>(rows: T[], dir: 'asc' | 'desc'): T[] {
  const sign = dir === 'asc' ? 1 : -1;
  return rows
    .map((r, i) => ({ r, i, hash: letterOf(r.name) === '#' }))
    .sort(
      (a, b) =>
        sign * (Number(a.hash) - Number(b.hash) || collator.compare(a.r.name.trim(), b.r.name.trim())) ||
        a.i - b.i,
    )
    .map((x) => x.r);
}

/** mailto: / tel: targets. A phone number with nothing dialable in it gets no link. */
export const telHref = (phone: string) => {
  const d = phone.replace(/[^\d+]/g, '');
  return /\d/.test(d) ? `tel:${d}` : null;
};

// A solid hairline under a link says "link" without a hover; the dashed rule
// stays reserved for the fields that can be edited in the list.
export const linkCls =
  'inline-flex min-h-11 max-w-full items-center text-sm text-neutral-600 underline decoration-neutral-300 underline-offset-4 hover:text-brand-700 hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded';
