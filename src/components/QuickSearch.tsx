"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { findPeople, loadPeople, type Person } from "@/lib/people";
import { SERIF } from "@/lib/site";

// The header's search: type part of a name, then pick the person. Enter opens the first one.
export default function QuickSearch({ input, onDone }: { input: RefObject<HTMLInputElement | null>; onDone: () => void }) {
  const router = useRouter();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [typed, setTyped] = useState("");
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    let showing = true;
    loadPeople().then((p) => showing && setPeople(p), () => showing && setFailed(true));
    return () => { showing = false; };
  }, []);

  const asked = typed.trim() !== "";
  const matches = people ? findPeople(people, typed) : [];

  // Up and down move between the box and the names under it
  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const stops = [input.current, ...(list.current?.querySelectorAll("a") ?? [])];
    const next = stops[stops.indexOf(document.activeElement as HTMLAnchorElement) + (e.key === "ArrowDown" ? 1 : -1)];
    e.preventDefault();
    next?.focus();
  }

  return (
    <div onKeyDown={onKeyDown} className="max-w-xl mx-auto px-4 sm:px-6 py-3 font-sans">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (!matches[0]) return;
          router.push(`/profiles/${matches[0].slug}`);
          onDone();
        }}
        className="relative"
      >
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6b6252]" aria-hidden="true" />
        <input
          ref={input}
          type="search"
          enterKeyHint="go"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label="Search by name, sport or charity"
          placeholder="Search a name, sport or charity"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          className="w-full bg-white border border-[#d4c9b0] rounded-sm pl-10 pr-4 py-2.5 text-base text-[#2c2c2c] placeholder-[#7a7060] focus:border-[#2c2c2c] transition-colors"
        />
      </form>

      <p role="status" className={asked && matches.length === 0 ? "pt-3 pb-1 text-sm text-[#5f5646]" : "sr-only"}>
        {!asked ? "" : failed ? "The search didn't load." : !people ? "Searching…" : matches.length === 0 ? "We couldn't find a match." : `${matches.length} found`}
      </p>
      {asked && matches.length === 0 && (failed || people) && (
        <Link href="/#directory" onClick={onDone} className="inline-block py-2 text-sm text-[#2c2c2c] underline underline-offset-2">
          Browse everyone
        </Link>
      )}

      {matches.length > 0 && (
        <ul ref={list} aria-label="People found" className="mt-2 divide-y divide-[#e8dfc8]">
          {matches.slice(0, 50).map(({ slug, name, note }) => (
            <li key={slug}>
              <Link href={`/profiles/${slug}`} prefetch={false} onClick={onDone} className="block px-2 py-2.5 hover:bg-[#f3ecda] focus-visible:bg-[#f3ecda]">
                <span className="block text-lg leading-snug font-bold text-[#2c2c2c]" style={SERIF}>{name}</span>
                <span className="block text-sm text-[#5f5646]">{note}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
