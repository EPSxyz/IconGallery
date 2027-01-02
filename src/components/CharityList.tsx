"use client";

import { useMemo } from "react";
import Link from "next/link";
import SearchBox from "@/components/SearchBox";
import { listNames, plain } from "@/lib/format";
import { useHashFilters } from "@/lib/useHashFilters";
import { SERIF } from "@/lib/site";

export type CharitySummary = { id: number; slug: string; name: string; mission: string | null; church: string | null; count: string; supporters: string[] };

const NAMED = 3;

export default function CharityList({ charities }: { charities: CharitySummary[] }) {
  const [filters, setFilters] = useHashFilters();
  const search = filters.q ?? "";
  const searchable = useMemo(
    () => new Map(charities.map((c) => [c.id, plain([c.name, c.mission, ...c.supporters].filter(Boolean).join(" \n "))])),
    [charities]
  );
  const q = plain(search.trim());
  const filtered = charities.filter((c) => !q || searchable.get(c.id)!.includes(q));

  return (
    <section aria-label="Charities" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8 space-y-5">
        <SearchBox
          label="Search by charity, cause or supporter"
          placeholder="Search a charity, cause or name"
          value={search}
          onChange={(q) => setFilters({ q })}
        />
        <p role="status" className="text-center text-xs text-[#6b6252] font-sans">
          {filtered.length === charities.length ? `${charities.length} charities` : `Showing ${filtered.length} of ${charities.length} charities`}
        </p>
      </div>
      {filtered.length === 0 ? (
        <p className="text-center py-16 font-sans text-base text-[#2c2c2c]">We couldn&apos;t find a match. Try another charity, cause or name.</p>
      ) : (
        <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => (
            <li key={c.id}>
              <Link
                href={`/charities/${c.slug}`}
                prefetch={false}
                className="h-full flex flex-col border border-[#d4c9b0] hover:border-[#2c2c2c] rounded-sm p-5 transition-colors"
              >
                <h2 className="text-lg font-bold text-[#2c2c2c] leading-snug" style={SERIF}>{c.name}</h2>
                {c.church && <p className="mt-1.5 text-xs font-semibold text-[#3a2e1e] font-sans">{c.church}</p>}
                {c.mission && <p className="mt-2 mb-4 text-sm text-[#4a3e2e] font-sans leading-relaxed line-clamp-3">{c.mission}</p>}
                <p className="mt-auto text-xs text-[#6b6252] font-sans leading-relaxed">
                  <span className="font-semibold text-[#3f6b4c]">{c.count}</span>{" · "}
                  {c.supporters.length > NAMED + 1
                    ? `${c.supporters.slice(0, NAMED).join(", ")} and ${c.supporters.length - NAMED} more`
                    : listNames(c.supporters)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
