import { getIcons } from "@/lib/directory";
import { iconLabel } from "@/lib/format";
import type { Person } from "@/lib/people";

// Everyone listed, in as few words as the header's search needs. Built ahead and refreshed like the pages,
// so a search never reaches the database, and what people type never reaches the server.
export const dynamic = "force-static";
export const revalidate = 300;

export async function GET() {
  const people: Person[] = (await getIcons()).map((icon) => ({
    slug: icon.slug,
    name: icon.name,
    sport: iconLabel(icon),
    charities: icon.charities.map((c) => c.name),
  }));
  return Response.json(people);
}
