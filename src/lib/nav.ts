// ─────────────────────────────────────────────────────────────────────
// The information architecture.
//
// Before this file there were twelve equal items in one flat bar — Overview,
// Cartridges, Harvest, Measurements, Marketing, Orders, Invoices, Tasks,
// Contacts, Documents, Settings, account — and nothing said which of them
// mattered or how any two were related. Twelve siblings is not a structure,
// it is a list of database tables with a nav bar drawn around it.
//
// The structure here starts from the working day instead:
//
//   "What needs doing today · who do I owe something to · what did the
//    growing room produce · did anyone pay me."
//
// Seven groups, each one a question with an answer:
//
//   Today     — the home screen. What needs attention, nothing else.
//   People    — Contacts, Leads, Clients. Three views of a person.
//   Money     — Orders, Invoices. Did we get paid.
//   Grow      — Harvest, Measurements, Cartridges. The growing room.
//   Outreach  — the daily sending work: agenda, calendar, channel queues.
//   Library   — Documents.
//   Settings  — admin and account.
//
// Leads live in People, not Outreach, because a lead is a person; the channel
// workspaces (/leads/linkedin and friends) live in Outreach because they are
// work queues, not people. That is the one place where the old URL layout and
// the new structure disagree, and it is resolved by `groupFor` rather than by
// moving a route.
//
// This file is the single source of truth for both navigations. The desktop
// header renders `GROUPS`; the phone's bottom tab bar renders the five with
// `tab: true`; the section bar under the header renders the current group's
// sections. Adding a screen means adding it here, in a group, on purpose —
// there is no longer a flat bar to drop it into.
// ─────────────────────────────────────────────────────────────────────

export type NavSection = {
  href: string;
  label: string;
  /** Hidden from managers. */
  adminOnly?: boolean;
};

export type GroupKey = 'today' | 'people' | 'money' | 'grow' | 'outreach' | 'library' | 'settings';

export type NavGroup = {
  key: GroupKey;
  label: string;
  /** Where the group opens. The section used most often, not an index page. */
  href: string;
  /** Second level. One entry (or none) means no section bar is drawn. */
  sections: NavSection[];
  adminOnly?: boolean;
  /** In the phone's bottom tab bar. Exactly five are, by design. */
  tab?: boolean;
};

export const GROUPS: NavGroup[] = [
  {
    key: 'today',
    label: 'Today',
    href: '/today',
    // Today triages; Tasks is the whole list behind it. They are the same
    // question — what needs doing — at two zoom levels, so they are one group.
    sections: [
      { href: '/today', label: 'Today' },
      { href: '/tasks', label: 'Tasks' },
    ],
    tab: true,
  },
  {
    key: 'grow',
    label: 'Grow',
    href: '/harvest',
    sections: [
      { href: '/harvest', label: 'Harvest' },
      { href: '/measurements', label: 'Measurements' },
      { href: '/cartridges', label: 'Cartridges' },
    ],
    tab: true,
  },
  {
    key: 'people',
    label: 'People',
    // Contacts first: fifty business cards from the expos, and looking one up
    // by name at a stand is the most common thing anybody does in this group.
    href: '/contacts',
    sections: [
      { href: '/contacts', label: 'Contacts' },
      // The card scanner belongs with the people it creates, and it is the one
      // screen opened standing at a stand with a card in the other hand.
      { href: '/scan', label: 'Scan' },
      { href: '/leads', label: 'Leads' },
      { href: '/clients', label: 'Clients' },
    ],
    tab: true,
  },
  {
    key: 'money',
    label: 'Money',
    href: '/orders',
    sections: [
      { href: '/orders', label: 'Orders' },
      { href: '/invoices', label: 'Invoices' },
    ],
    tab: true,
  },
  {
    key: 'outreach',
    label: 'Outreach',
    href: '/marketing/today',
    sections: [
      { href: '/marketing/today', label: 'Agenda' },
      { href: '/marketing/calendar', label: 'Calendar' },
      { href: '/leads/linkedin', label: 'LinkedIn' },
      { href: '/leads/instagram', label: 'Instagram' },
      { href: '/leads/whatsapp', label: 'WhatsApp' },
    ],
    adminOnly: true,
  },
  {
    key: 'library',
    label: 'Library',
    href: '/documents',
    sections: [],
  },
  {
    key: 'settings',
    label: 'Settings',
    href: '/admin',
    sections: [
      { href: '/admin', label: 'Settings', adminOnly: true },
      { href: '/account', label: 'Account' },
    ],
  },
];

/** The five phone destinations, in thumb order. `More` is added by the tab bar. */
export const TAB_GROUPS = GROUPS.filter((g) => g.tab);

/** Groups that are not phone tabs — what /more offers. */
export const MORE_GROUPS = GROUPS.filter((g) => !g.tab);

export const groupByKey = (key: GroupKey) => GROUPS.find((g) => g.key === key)!;

const CHANNEL_PREFIXES = ['/leads/linkedin', '/leads/instagram', '/leads/whatsapp'];

const startsWith = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

/**
 * Which group a path belongs to. Order matters: the narrow rules (outreach's
 * channel queues inside /leads, the cartridge hub's legacy /admin deep links)
 * are tested before the broad ones they sit inside.
 */
export function groupFor(path: string): GroupKey | null {
  if (startsWith(path, '/today') || startsWith(path, '/dashboard')) return 'today';

  // Outreach before People: the channel queues live under /leads.
  if (startsWith(path, '/marketing') || CHANNEL_PREFIXES.some((p) => startsWith(path, p))) {
    return 'outreach';
  }
  if (
    startsWith(path, '/contacts') ||
    startsWith(path, '/scan') ||
    startsWith(path, '/leads') ||
    startsWith(path, '/clients')
  ) {
    return 'people';
  }

  if (startsWith(path, '/orders') || startsWith(path, '/invoices')) return 'money';

  // Grow before Settings: the cartridge hub's batch and journal pages still
  // answer on their old /admin/* URLs.
  if (
    startsWith(path, '/harvest') ||
    startsWith(path, '/measurements') ||
    startsWith(path, '/cartridges') ||
    startsWith(path, '/admin/cartridges') ||
    startsWith(path, '/admin/experiments')
  ) {
    return 'grow';
  }

  if (startsWith(path, '/documents')) return 'library';

  if (startsWith(path, '/admin') || startsWith(path, '/account') || startsWith(path, '/print-helper')) {
    return 'settings';
  }

  if (startsWith(path, '/tasks')) return 'today';

  return null;
}

/** Is this section the one on screen? */
export function sectionIsCurrent(sectionHref: string, path: string): boolean {
  // The Leads section covers a lead's own page but not the channel queues,
  // which belong to Outreach.
  if (sectionHref === '/leads') {
    return startsWith(path, '/leads') && !CHANNEL_PREFIXES.some((p) => startsWith(path, p));
  }
  // The cartridge hub keeps its old deep links.
  if (sectionHref === '/cartridges') {
    return (
      startsWith(path, '/cartridges') ||
      startsWith(path, '/admin/cartridges') ||
      startsWith(path, '/admin/experiments')
    );
  }
  // Settings is a tile hub: every /admin page that is not the cartridge hub
  // hangs off it.
  if (sectionHref === '/admin') {
    return (
      startsWith(path, '/admin') &&
      !startsWith(path, '/admin/cartridges') &&
      !startsWith(path, '/admin/experiments')
    );
  }
  return startsWith(path, sectionHref);
}

/** The sections of a group that this user may see. */
export function visibleSections(group: NavGroup, isAdmin: boolean): NavSection[] {
  return group.sections.filter((s) => isAdmin || !s.adminOnly);
}

export function visibleGroups(isAdmin: boolean): NavGroup[] {
  return GROUPS.filter((g) => isAdmin || !g.adminOnly);
}
