import { notFound } from "next/navigation";
import { getIcons } from "@/lib/directory";
import { countPeople, listNames } from "@/lib/format";
import { buildCharities } from "@/lib/icons";
import { shareImage, size } from "@/lib/shareImage";

export { size };
export const alt = "Fan Funds charity card";
export const contentType = "image/png";

// Drawn the first time a page is shared, then kept.
export const revalidate = 86400;
export function generateStaticParams() {
  return [];
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const entry = buildCharities(await getIcons()).find((e) => e.charity.slug === slug);
  if (!entry) notFound();
  const names = entry.supporters.map((s) => s.icon.name);
  return shareImage({
    eyebrow: `Supported by ${countPeople(entry.supporters.map((s) => s.icon))}`,
    title: entry.charity.name,
    lines: [names.length > 4 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : listNames(names)],
  });
}
