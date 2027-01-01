// Facts about a page in the schema.org format, which search engines and assistants read.
// Only what the page itself shows goes in here.

import { charityNavigatorUrl } from "@/lib/charityNavigator";
import { safeUrl } from "@/lib/format";
import type { Charity, CharityEntry, Icon } from "@/lib/icons";
import { guidePath, type Guide } from "@/lib/resources";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const profileUrl = (i: Pick<Icon, "slug">) => `${SITE_URL}/profiles/${i.slug}`;
const charityUrl = (c: Pick<Charity, "slug">) => `${SITE_URL}/charities/${c.slug}`;

const person = (i: Pick<Icon, "name" | "slug">) => ({ "@type": "Person", "@id": `${profileUrl(i)}#person`, name: i.name, url: profileUrl(i) });

function organization(c: CharityEntry["charity"], founders: Pick<Icon, "name" | "slug">[]) {
  const donate = safeUrl(c.donation_url);
  return {
    "@type": "NGO",
    "@id": `${charityUrl(c)}#charity`,
    name: c.name,
    url: charityUrl(c),
    description: c.description ?? c.mission_statement ?? undefined,
    taxID: c.ein ?? undefined,
    sameAs: charityNavigatorUrl(c.ein) ?? undefined,
    founder: founders.length > 0 ? founders.map(person) : undefined,
    potentialAction: donate ? { "@type": "DonateAction", target: donate } : undefined,
  };
}

function breadcrumbs(parent: { name: string; url: string }, name: string) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: parent.name, item: parent.url },
      { "@type": "ListItem", position: 2, name },
    ],
  };
}

const graph = (...items: object[]) => ({ "@context": "https://schema.org", "@graph": items });

export function profileData(icon: Icon) {
  return graph(
    { "@type": "ProfilePage", "@id": profileUrl(icon), url: profileUrl(icon), mainEntity: person(icon) },
    ...icon.charities.map((c) => organization(c, c.relationship_type === "Founder" ? [icon] : [])),
    breadcrumbs({ name: "Directory", url: SITE_URL }, icon.name)
  );
}

export function charityData({ charity, supporters }: CharityEntry) {
  return graph(
    organization(charity, supporters.filter((s) => s.relationship_type === "Founder").map((s) => s.icon)),
    breadcrumbs({ name: "Charities", url: `${SITE_URL}/charities` }, charity.name)
  );
}

export function guideData(g: Guide) {
  return graph(
    {
      "@type": "Article",
      "@id": `${SITE_URL}${guidePath(g)}`,
      url: `${SITE_URL}${guidePath(g)}`,
      headline: g.title,
      description: g.description,
      dateModified: g.updated,
      publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
    },
    breadcrumbs({ name: "Resources", url: `${SITE_URL}/resources` }, g.title)
  );
}

export const siteData = graph({ "@type": "WebSite", name: SITE_NAME, alternateName: ["FanFunds", "fanfunds.org"], url: SITE_URL });
