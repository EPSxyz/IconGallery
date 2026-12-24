import { Award } from "lucide-react";
import Link from "next/link";
import SourceLinks from "@/components/SourceLinks";
import { levelLabel } from "@/lib/format";
import type { Recognition } from "@/lib/icons";
import { SERIF } from "@/lib/site";

// Awards for giving back, given pride of place at the top of a profile.
export default function AwardsPanel({ awards }: { awards: Recognition[] }) {
  if (awards.length === 0) return null;
  return (
    <section aria-labelledby="awards" className="bg-[#3a2e1e] px-6 py-7 sm:px-10">
      <h2 id="awards" className="flex items-center justify-center gap-2 text-[11px] uppercase tracking-widest text-[#c9b98a] font-sans">
        <Award className="w-4 h-4" aria-hidden="true" />
        Honored for giving back
      </h2>
      <ul className="mt-5 space-y-5">
        {awards.map((a) => (
          <li key={a.id} className="text-center">
            <p className="text-xl sm:text-2xl font-bold text-[#fdfbf7] leading-snug" style={SERIF}>{a.recognitions.name}</p>
            <p className="mt-1 text-sm text-[#e8dfc8] font-sans">
              {levelLabel(a.level)}, {a.year}
              {a.charities && ` · for ${a.charities.name}`}
            </p>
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
