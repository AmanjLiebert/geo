import type { ApplicationRole } from "@/lib/auth-api";

// ---------------------------------------------------------------------------
// Navigation item types
// ---------------------------------------------------------------------------

export type NavItem = {
  /** Stable identifier for the item — never a translated label. */
  id: string;
  /** Display label shown in the UI. */
  label: string;
  /**
   * Path to link to.  Only set when the route exists in this release.
   * When undefined the item is rendered as "coming next" without a link.
   */
  href?: string;
  /** Short accessible description used for icon-only or tooltip rendering. */
  description: string;
};

export type NavSection = {
  /** Stable section identifier. */
  id: "scientific" | "operational";
  /** Section heading shown in the sidebar. */
  label: string;
  items: NavItem[];
};

export type DashboardNav = {
  /** Sections shown for this role.  Empty array for visitor. */
  sections: NavSection[];
};

// ---------------------------------------------------------------------------
// Navigation configuration
// ---------------------------------------------------------------------------

const SCIENTIFIC_SECTION: NavSection = {
  id: "scientific",
  label: "Scientific workspace",
  items: [
    {
      id: "records",
      label: "Records",
      href: "/dashboard/records",
      description: "Geological records: view, create, and edit draft records.",
    },
    {
      id: "categories",
      label: "Categories",
      href: "/dashboard/categories",
      description: "Organize geological categories and subcategories.",
    },
    {
      id: "map",
      label: "Map",
      href: "/dashboard/map",
      description: "Add and manage places on the visitor map.",
    },
    {
      id: "research",
      label: "Research",
      href: "/dashboard/research",
      description: "Research publications, documents, and references.",
    },
  ],
};

const ABOUT_HREF = "/dashboard/site-pages/about";
const SITE_PAGES_HREF = "/dashboard/site-pages";
const ABOUT_ITEM: NavItem = {
  id: "about-page",
  label: "About page",
  href: ABOUT_HREF,
  description: "Edit and publish the public About page.",
};

const OPERATIONAL_SECTION: NavSection = {
  id: "operational",
  label: "Operations",
  items: [
    ABOUT_ITEM,
    {
      id: "news",
      label: "News",
      href: "/dashboard/news",
      description: "Geological news articles: browse and filter editorial items.",
    },
    {
      id: "site-pages",
      label: "Site pages",
      href: SITE_PAGES_HREF,
      description: "Managed pages: about, contact, privacy, and terms.",
    },
    {
      id: "users",
      label: "Users",
      href: "/dashboard/users",
      description: "Invite teachers, activate or disable accounts.",
    },
  ],
};

// ---------------------------------------------------------------------------
// Public API — pure function, no side-effects
// ---------------------------------------------------------------------------

/**
 * Returns the navigation configuration for the given application role.
 *
 * - visitor  → no workspace sections
 * - teacher  → scientific workspace and About editing
 * - admin    → scientific workspace + small operational section (News, Site pages, Users)
 *
 * No role receives taxonomy, templates, audit-logs, permissions, backups,
 * AI tooling, shop configuration, or technical settings.
 */
export function getDashboardNavigation(role: ApplicationRole): DashboardNav {
  switch (role) {
    case "teacher":
      return { sections: [SCIENTIFIC_SECTION, {
        ...OPERATIONAL_SECTION,
        label: "Website",
        items: [ABOUT_ITEM],
      }] };
    case "admin":
      return { sections: [SCIENTIFIC_SECTION, OPERATIONAL_SECTION] };
    case "visitor":
      return { sections: [] };
  }
}

/**
 * Shared current-route check for desktop and mobile dashboard navigation.
 * The trailing slash keeps `/dashboard/records` from matching unrelated paths
 * such as `/dashboard/records-archive`.
 */
export function isDashboardNavItemCurrent(
  pathname: string,
  href: string,
): boolean {
  if (href === SITE_PAGES_HREF && (pathname === ABOUT_HREF || pathname.startsWith(`${ABOUT_HREF}/`))) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}
