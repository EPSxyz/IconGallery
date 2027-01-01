// The resource library. To add a guide: write it in a file here, like the others, and add it to GUIDES.
// The library page, its search, the sitemap and the guide's own page pick it up.

import { publicCharityOrPrivateFoundation } from "./public-charity-or-private-foundation";
import type { Guide } from "@/lib/resources";

// Always at the top of the library under "Start Here", in this order. Keep it to the three or four
// that everything else builds on.
export const FEATURED: Guide[] = [publicCharityOrPrivateFoundation];

export const GUIDES: Guide[] = [publicCharityOrPrivateFoundation].sort((a, b) => b.updated.localeCompare(a.updated));
