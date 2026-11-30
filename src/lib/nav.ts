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
// Six groups, each one a question with an answer:
//
//   Today     — the home screen. What needs attention, nothing else.
//   People    — Leads, Suppliers, Office, Clients. One person row (Contact)
//               with a kind, plus the staff and the accounts we invoice.
//   Money     — Orders, Invoices. Did we get paid.
//   Grow      — Harvest, Measurements, Cartridges. The growing room.
//   Library   — Documents.
//   Settings  — admin and account.
//
// There was a seventh, Outreach: an agenda, a calendar and three per-channel
// sending queues under /leads, built for a cold e-mail campaign. The campaign
// did not work and the group is gone (2026-11), along with the sending screens,
// the cron routes and the "a lead is a slot in a sequence" reading of /leads.
// A lead is a person who got in touch, and lives in People with the other two
// views of a person — which is why `groupFor` no longer needs a narrow rule to
// claim part of /leads for somewhere else.
//
// This file is the single source of truth for both navigations. The desktop
// header renders `GROUPS`; the phone's bottom tab bar renders the four with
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

export type GroupKey = 'today' | 'people' | 'money' | 'grow' | 'library' | 'settings';

export type NavGroup = {
  key: GroupKey;
  label: string;
  /** Where the group opens. The section used most often, not an index page. */
  href: string;
  /** Second level. One entry (or none) means no section bar is drawn. */
  sections: NavSection[];
  adminOnly?: boolean;
  /** In the phone's bottom tab bar. Exactly four are, by design. */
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
    // Leads first: looking a person up by name at a stand is the most common
    // thing anybody does in this group, and almost everybody in People is a
    // lead. The URL is /contacts because that is where these people have
    // always lived — Contacts and Leads were one list all along (2026-11).
    href: '/contacts',
    sections: [
      { href: '/contacts', label: 'Leads' },
      { href: '/suppliers', label: 'Suppliers' },
      // The company's own staff: they are the CRM's login accounts, and the
      // list of who to ring belongs with the other people, not in Settings.
      { href: '/office', label: 'Office' },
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

/** The four phone destinations, in thumb order. `More` is added by the tab bar. */
export const TAB_GROUPS = GROUPS.filter((g) => g.tab);

/** Groups that are not phone tabs — what /more offers. */
export const MORE_GROUPS = GROUPS.filter((g) => !g.tab);

export const groupByKey = (key: GroupKey) => GROUPS.find((g) => g.key === key)!;

const startsWith = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

/**
 * Which group a path belongs to. Order matters: the narrow rules (the cartridge
 * hub's legacy /admin deep links) are tested before the broad ones they sit
 * inside.
 */
export function groupFor(path: string): GroupKey | null {
  if (startsWith(path, '/today') || startsWith(path, '/dashboard')) return 'today';

  if (
    startsWith(path, '/contacts') ||
    // The card scanner is no longer a section of its own — it is one of the
    // two ways to start a new lead — but it is still a People screen, so the
    // group header and the bottom tab say People while it is open.
    startsWith(path, '/scan') ||
    startsWith(path, '/suppliers') ||
    startsWith(path, '/office') ||
    // /leads only redirects now (to the Leads list, or to the person a lead
    // was merged into). It stays claimed so the one frame it is on screen is
    // not a frame with no group.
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
