import { notFound } from "next/navigation";
import { getIcons } from "@/lib/directory";
import { iconLabel } from "@/lib/format";
import { shareImage, size } from "@/lib/shareImage";

export { size };
export const alt = "Fan Funds profile card";
export const contentType = "image/png";

// Drawn the first time a page is shared, then kept.
export const revalidate = 86400;
export function generateStaticParams() {
  return [];
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const icon = (await getIcons()).find((i) => i.slug === slug);
  if (!icon) notFound();
  return shareImage({ eyebrow: iconLabel(icon), title: icon.name, lines: icon.charities.slice(0, 3).map((c) => c.name) });
}
