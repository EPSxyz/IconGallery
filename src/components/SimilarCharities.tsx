import Link from "next/link";
import { Heart } from "lucide-react";
import DonateAndTell from "@/components/DonateAndTell";
import { listNames, safeUrl } from "@/lib/format";
import { SERIF } from "@/lib/site";
import type { Suggestion } from "@/lib/similar";

const NAMED = 2;

// Shown where a fan has nowhere to give: charities with the same causes that do take donations.
// With `donor`, the gift can be recorded in that person's honor, as with their own charities.
export default function SimilarCharities({ heading, intro, suggestions, donor }: {
  heading: string;
  intro: string;
  suggestions: Suggestion[];
  donor?: { to: string; trial: boolean };
}) {
  return (
    <section aria-labelledby="similar" className="px-6 py-8 sm:px-10 bg-[#f3ecda]">
      <h2 id="similar" className="text-2xl font-semibold text-[#3a2e1e] leading-snug text-balance" style={SERIF}>{heading}</h2>
      <p className="mt-2 text-sm text-[#2c2c2c] font-sans leading-relaxed">{intro}</p>
      <ul className="mt-4 divide-y divide-[#d4c9b0] border-y border-[#d4c9b0]">
        {suggestions.map(({ charity, shared, supporters }) => (
          <li key={charity.id} className="py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
            <div className="flex-1 min-w-0 font-sans">
              <h3 className="text-lg font-bold leading-snug" style={SERIF}>
                <Link href={`/charities/${charity.slug}`} className="underline decoration-[#c9b98a] decoration-1 underline-offset-4 hover:decoration-[#2c2c2c]">
                  {charity.name}
                </Link>
              </h3>
              <p className="mt-1 text-sm text-[#34593f] font-semibold">{shared.join(" · ")}</p>
              <p className="mt-0.5 text-sm text-[#5c5344]">
                Supported by {supporters.length > NAMED + 1 ? `${supporters.slice(0, NAMED).join(", ")} and ${supporters.length - NAMED} more` : listNames(supporters)}
              </p>
            </div>
            <div className="flex sm:w-36 shrink-0">
              {donor ? (
                <DonateAndTell person={donor.to} charity={charity.name} href={safeUrl(charity.donation_url)} trial={donor.trial} compact />
              ) : (
                <a href={safeUrl(charity.donation_url)!} target="_blank" rel="noopener noreferrer" aria-label={`Donate to ${charity.name}`}
                  className="flex-1 flex items-center justify-center gap-2 bg-[#3f6b4c] hover:bg-[#34593f] text-white text-[11px] tracking-widest uppercase font-sans py-3 rounded-sm transition-colors duration-200">
                  <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                  Donate
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-[#5c5344] font-sans leading-relaxed">
        Fan Funds chose these by cause. They aren&apos;t recommendations from {donor?.to ?? "the people or charities named here"}.{" "}
        <Link href="/charities" className="underline underline-offset-2 hover:text-[#2c2c2c]">See all charities</Link>
      </p>
    </section>
  );
}
