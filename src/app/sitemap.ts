import type { MetadataRoute } from "next";
import { getIcons } from "@/lib/directory";
import { buildCharities } from "@/lib/icons";
import { guidePath } from "@/lib/resources";
import { SITE_URL } from "@/lib/site";
import { GUIDES } from "@/resources";

// Add new public pages here. Profiles and charities add themselves.
const PATHS = ["", "/profiles", "/charities", "/awards", "/resources", "/about", "/donated", "/claim", "/terms", "/privacy"];

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const icons = await getIcons();
  return [
    ...PATHS,
    ...GUIDES.map(guidePath),
    ...icons.map((i) => `/profiles/${i.slug}`),
    ...buildCharities(icons).map((e) => `/charities/${e.charity.slug}`),
  ].map((path) => ({ url: `${SITE_URL}${path}` }));
}
