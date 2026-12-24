import Link from "next/link";
import { Award } from "lucide-react";
import { PageIntro } from "@/components/PageParts";
import ShareButton from "@/components/ShareButton";
import { getIcons } from "@/lib/directory";
import { iconLabel } from "@/lib/format";
import { buildAwards, type AwardGroup } from "@/lib/icons";
import { pageMetadata, SERIF } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Honored for Giving Back",
  description: "Athletes, coaches and sports broadcasters recognized for their charity and community work, and the awards they received.",
  path: "/awards",
});

export const revalidate = 300;

export default async function AwardsPage() {
  const groups = buildAwards(await getIcons());
  return (
    <>
      <PageIntro title="Honored for Giving Back">
        <p>People in our directory who have been recognized for their charity and community work.</p>
        <div className="mt-6"><ShareButton title="Honored for giving back, on Fan Funds" /></div>
      </PageIntro>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-12">
        {groups.map((g) => (
          <section key={g.name} aria-label={g.name} className="border-2 border-[#3a2e1e] rounded-sm">
            <h2 className="flex items-center justify-center gap-3 bg-[#3a2e1e] text-[#fdfbf7] text-xl sm:text-2xl font-bold px-5 py-4 text-center leading-snug" style={SERIF}>
              <Award className="w-5 h-5 text-[#c9b98a] flex-shrink-0" aria-hidden="true" />
              {g.name}
            </h2>
            <div className="p-5 sm:p-8 space-y-8">
              <Honorees title="Winners" entries={g.entries.filter((e) => e.award.level === "winner")} />
              <Honorees title="Nominees" entries={g.entries.filter((e) => e.award.level === "nominee")} />
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

function Honorees({ title, entries }: { title: string; entries: AwardGroup["entries"] }) {
  if (entries.length === 0) return null;
  return (
    <div>
      <h3 className="text-[11px] uppercase tracking-widest text-[#6b6252] font-sans mb-3">{title}</h3>
      <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {entries.map(({ icon, award }) => (
          <li key={award.id}>
            <Link
              href={`/profiles/${icon.slug}`}
              prefetch={false}
              className="h-full flex items-baseline gap-3 border border-[#d4c9b0] hover:border-[#2c2c2c] rounded-sm px-4 py-3 transition-colors"
            >
              <span className="font-mono text-sm font-bold text-[#3f6b4c]">{award.year}</span>
              <span>
                <span className="block font-bold text-[#2c2c2c] leading-snug" style={SERIF}>{icon.name}</span>
                <span className="block text-xs text-[#6b6252] font-sans">{iconLabel(icon)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
