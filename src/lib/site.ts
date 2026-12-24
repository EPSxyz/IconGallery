export const SITE_URL = "https://www.fanfunds.org";
export const SITE_NAME = "Fan Funds";

// The site's heading typeface
export const SERIF = { fontFamily: "var(--font-playfair), Georgia, serif" };

// A page's own title, description and address, for search results and for links people share.
export function pageMetadata({ title, description, path }: { title: string; description: string; path: string }) {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { siteName: SITE_NAME, type: "website" as const, locale: "en_US", url: path, title, description },
  };
}
