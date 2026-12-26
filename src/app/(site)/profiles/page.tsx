import Link from "next/link";
import { PageIntro } from "@/components/PageParts";
import { getIcons } from "@/lib/directory";
import { anchor, iconLabel } from "@/lib/format";
import type { Icon } from "@/lib/icons";
import { pageMetadata, SERIF } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Athletes and Their Charities, by Sport",
  description: "Every athlete, coach and sports broadcaster on Fan Funds, listed by sport with the foundations and charities they support.",
  path: "/profiles",
});

export const revalidate = 300;

// A plain list of everyone. The home page draws only the cards near the screen, so this is where
// search engines, and anyone who prefers a list, can find every profile.
export default async function ProfilesPage() {
  const bySport = new Map<string, Icon[]>();
  for (const icon of await getIcons()) bySport.set(iconLabel(icon), [...(bySport.get(iconLabel(icon)) ?? []), icon]);
  const sports = [...bySport].sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b));

  return (
    <>
      <PageIntro title="Athletes and Their Charities">
        <p>Everyone in the directory, by sport, with the causes they champion.</p>
      </PageIntro>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <nav aria-label="Profiles by sport" className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm font-sans">
          {sports.map(([sport]) => (
            <a key={sport} href={`#${anchor(sport)}`} className="py-1.5 text-[#3f6b4c] underline underline-offset-4 hover:text-[#2c2c2c]">{sport}</a>
          ))}
        </nav>
        {sports.map(([sport, icons]) => (
          <section key={sport} id={anchor(sport)} aria-label={sport} className="pt-10 scroll-mt-20">
            <h2 className="text-3xl font-bold text-[#2c2c2c] border-b border-[#d4c9b0] pb-3" style={SERIF}>{sport}</h2>
            <ul className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3 font-sans">
              {icons.map((icon) => (
                <li key={icon.id} className="leading-snug">
                  <Link href={`/profiles/${icon.slug}`} prefetch={false} className="inline-block py-1 font-bold text-[#2c2c2c] underline underline-offset-4 decoration-[#3f6b4c] hover:text-[#3f6b4c]">
                    {icon.name}
                  </Link>
                  <p className="text-sm text-[#6b6252]">{icon.charities.map((c) => c.name).join(", ")}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
