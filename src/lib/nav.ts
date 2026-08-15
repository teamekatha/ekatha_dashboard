export interface NavItem {
  pageKey: string;
  label: string;
  href: string;
  icon: string;
  section: "Main" | "Admin";
  children?: Omit<NavItem, "section" | "children">[];
}

/** Full nav. The sidebar filters this by the user's allowedPages. */
export const NAV_ITEMS: NavItem[] = [
  {
    pageKey: "overview",
    label: "Home Page",
    href: "/",
    icon: "🏠",
    section: "Main",
    children: [
      { pageKey: "home-hero", label: "Hero", href: "/hero", icon: "★" },
      { pageKey: "home-about", label: "About", href: "/about", icon: "❖" },
      { pageKey: "home-counters", label: "Counters", href: "/counters", icon: "＃" },
      { pageKey: "home-impact", label: "Impact", href: "/impact", icon: "▤" },
      { pageKey: "home-gallery", label: "Gallery", href: "/gallery", icon: "▦" },
      { pageKey: "home-stories", label: "Stories", href: "/stories", icon: "❝" },
      { pageKey: "home-team", label: "Team", href: "/team", icon: "☺" },
      { pageKey: "home-faq", label: "FAQ", href: "/faq", icon: "?" },
    ],
  },
  { pageKey: "form-control", label: "Form Control", href: "/form-control", icon: "📝", section: "Main" },
  {
    pageKey: "applications",
    label: "Applications",
    href: "/applications",
    icon: "🔍",
    section: "Main",
    children: [
      // The archive of applications a human has signed off, and the only place
      // the printable record is offered.
      { pageKey: "applications", label: "Verified records", href: "/applications/verified", icon: "✓" },
    ],
  },
  { pageKey: "news", label: "Media Coverage", href: "/news", icon: "📰", section: "Main" },

  { pageKey: "users", label: "User Control", href: "/users", icon: "⚿", section: "Admin" },
];

export const SECTION_ORDER: NavItem["section"][] = ["Main", "Admin"];

/** Every route the nav knows about, longest first, so `/a/b` beats `/a`. */
const ROUTES: Array<{ href: string; pageKey: string }> = NAV_ITEMS.flatMap((item) => [
  { href: item.href, pageKey: item.pageKey },
  ...(item.children ?? []).map((c) => ({ href: c.href, pageKey: c.pageKey })),
]).sort((a, b) => b.href.length - a.href.length);

/**
 * Which permission a path needs, or null if this route is not gated.
 *
 * Hiding an item from the sidebar is not access control — the URL is still
 * typeable, and a bookmark outlives a permission change. This is what lets the
 * dashboard layout decide *before rendering* whether a page may open, instead of
 * letting it mount, fire its requests, collect a 403 from each one and report
 * that as a row of failures.
 *
 * Unknown routes return null and are left alone: a page this map has not been
 * taught about should still open, and the API refuses it regardless — the server
 * is the boundary, this is the user experience of it.
 */
export function pageKeyForPath(pathname: string): string | null {
  if (pathname === "/") return "overview";
  const match = ROUTES.find(
    (r) => r.href !== "/" && (pathname === r.href || pathname.startsWith(`${r.href}/`)),
  );
  return match?.pageKey ?? null;
}

/**
 * Maps a nav href to the SWR key its page fetches, so the sidebar can warm the
 * cache on hover. Only routes with a known, safe GET endpoint are listed; a
 * missing entry simply means no prefetch (never a bad request).
 */
export const PREFETCH_KEY_BY_HREF: Record<string, string> = {
  "/": "/api/overview",
  "/hero": "/api/hero",
  "/about": "/api/home-text",
  "/counters": "/api/counters",
  "/impact": "/api/impact",
  "/gallery": "/api/gallery",
  "/stories": "/api/stories",
  "/team": "/api/team",
  "/faq": "/api/faq",
  "/form-control": "/api/form-control",
  "/applications": "/api/applications",
  "/applications/verified": "/api/applications/verified",
  "/news": "/api/news",
  "/users": "/api/users",
};
