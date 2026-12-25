import { Award } from "lucide-react";
import Link from "next/link";
import SourceLinks from "@/components/SourceLinks";
import type { ProfileAward } from "@/lib/awards";
import { SERIF } from "@/lib/site";

// Awards for giving back, shown on a profile below the charities.
export default function AwardsPanel({ awards }: { awards: ProfileAward[] }) {
  if (awards.length === 0) return null;
  return (
    <section aria-labelledby="awards" className="bg-[#3a2e1e] px-6 py-7 sm:px-10">
      <h2 id="awards" className="flex items-center justify-center gap-2 text-[11px] uppercase tracking-widest text-[#c9b98a] font-sans">
        <Award className="w-4 h-4" aria-hidden="true" />
        Honored for giving back
      </h2>
      <ul className="mt-5 space-y-5">
        {awards.map((a) => (
          <li key={a.name} className="text-center">
            <p className="text-xl sm:text-2xl font-bold text-[#fdfbf7] leading-snug" style={SERIF}>{a.name}</p>
            {a.honors.map(({ label, years, charity }) => (
              <p key={`${label} ${charity}`} className="mt-1 text-sm text-[#e8dfc8] font-sans">
                {label}, {years.join(", ")}
                {charity && ` · for ${charity}`}
              </p>
            ))}
            <div className="mt-1 [&_a]:text-[#c9b98a] [&_a:hover]:text-white [&_p]:text-[#c9b98a]">
              <SourceLinks sources={a.sources} />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-center text-xs font-sans">
        <Link href="/awards" className="inline-block py-1.5 text-[#e8dfc8] underline underline-offset-2 hover:text-white">
          See everyone honored for giving back
        </Link>
      </p>
    </section>
  );
}
