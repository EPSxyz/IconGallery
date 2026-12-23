import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Add new public pages here.
const PATHS = ["", "/about", "/claim", "/terms", "/privacy"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PATHS.map((path) => ({ url: `${SITE_URL}${path}` }));
}
