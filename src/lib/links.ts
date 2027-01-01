// The site's own pages, as the header, its menu and the footer list them.

type SiteLink = { label: string; href: string; note: string };

export const MAIN_LINKS: SiteLink[] = [
  { label: "Athletes", href: "/", note: "Find a favorite and the charities they support" },
  { label: "Charities", href: "/charities", note: "See who champions each one" },
  { label: "Awards", href: "/awards", note: "People honored for giving back" },
];
export const RESOURCES: SiteLink = { label: "Resources", href: "/resources", note: "Plain-language guides to giving" };
export const BY_SPORT: SiteLink = { label: "Athletes by Sport", href: "/profiles", note: "Everyone in one list" };
export const ABOUT: SiteLink = { label: "About Us", href: "/about", note: "Why we built Fan Funds" };
export const CLAIM: SiteLink = { label: "Claim a Profile", href: "/claim", note: "For athletes and their teams" };
export const DONATED: SiteLink = { label: "I Donated", href: "/donated", note: "Tell us about a gift you made" };
