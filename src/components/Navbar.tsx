"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Menu, Search, X } from "lucide-react";
import QuickSearch from "@/components/QuickSearch";
import SeasonHeart from "@/components/SeasonHeart";
import { sportsDay } from "@/lib/day";
import { ABOUT, CLAIM, DONATED, MAIN_LINKS, RESOURCES } from "@/lib/links";
import type { LogoChange } from "@/lib/logo";
import { loadPeople } from "@/lib/people";
import { SERIF } from "@/lib/site";

const text = "py-3 text-sm font-sans whitespace-nowrap transition-colors decoration-[#3f6b4c] decoration-2 underline-offset-8 hover:text-[#2c2c2c] aria-[current]:text-[#2c2c2c] aria-[current]:underline";

// Profile pages belong to Athletes, and each charity's page to Charities.
function isCurrent(href: string, path: string) {
  return href === "/" ? path === "/" || path.startsWith("/profiles/") : path === href || path.startsWith(`${href}/`);
}

const noUpdates = () => () => {};

// As much as fits stays in view: everything on a computer, the directory's three lists on a tablet,
// and the logo, the search and "I Donated" on a phone. Whatever is left out is in the menu.
export default function Navbar({ logo }: { logo: LogoChange[] }) {
  const path = usePathname();
  // What is open under the header, and the page it was opened on, so moving on closes it
  const [panel, setPanel] = useState<{ name: "menu" | "search"; on: string } | null>(null);
  const open = panel?.on === path ? panel.name : null;
  // The page may have been built on an earlier day, so the browser checks the date again
  const today = useSyncExternalStore(noUpdates, () => sportsDay(), () => logo[0].from);
  const { mark } = logo.findLast((change) => change.from <= today) ?? logo[0];
  const header = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = () => setPanel(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      (open === "menu" ? menuButton : searchButton).current?.focus();
    };
    const onOutside = (e: Event) => { if (!header.current?.contains(e.target as Node)) close(); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("focusin", onOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("focusin", onOutside);
    };
  }, [open]);

  function toggle(name: "menu" | "search") {
    // Drawn at once, because iPhones only bring up the keyboard for a box focused during the tap itself
    flushSync(() => setPanel(open === name ? null : { name, on: path }));
    searchInput.current?.focus();
  }
  const fetchPeople = () => { loadPeople().catch(() => {}); }; // a head start; the search itself reports a failure

  const current = (href: string) => (isCurrent(href, path) ? "page" as const : undefined);
  const person = path.match(/^\/profiles\/([^/]+)$/)?.[1];
  const donated = person ? `${DONATED.href}?for=${person}` : DONATED.href;

  return (
    <header ref={header} className="sticky top-0 z-40 bg-[#fdfbf7] border-b border-[#d4c9b0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center gap-3 sm:gap-5 lg:gap-8">
        <Link href="/" className="flex items-center gap-2 md:gap-2.5 text-xl md:text-2xl whitespace-nowrap font-bold text-[#2c2c2c] tracking-tight" style={SERIF}>
          <SeasonHeart mark={mark} className="w-7 md:w-9 h-auto shrink-0 max-[359px]:hidden" />
          Fan Funds
        </Link>

        <nav aria-label="Main" className="hidden sm:flex gap-5 lg:gap-7 text-[#5f5646]">
          {MAIN_LINKS.map(({ label, href }) => (
            <Link key={href} href={href} aria-current={current(href)} className={text}>{label}</Link>
          ))}
          <Link href={RESOURCES.href} aria-current={current(RESOURCES.href)} className={`${text} hidden md:block`}>{RESOURCES.label}</Link>
          <Link href={ABOUT.href} aria-current={current(ABOUT.href)} className={`${text} hidden lg:block`}>{ABOUT.label}</Link>
        </nav>

        <div className="ml-auto flex items-center gap-1 min-[375px]:gap-2 lg:gap-5 text-[#5f5646]">
          <Link href={CLAIM.href} aria-current={current(CLAIM.href)} className={`${text} hidden lg:block`}>{CLAIM.label}</Link>
          <button
            ref={searchButton}
            type="button"
            aria-label="Search"
            aria-expanded={open === "search"}
            aria-controls="site-search"
            onPointerEnter={fetchPeople}
            onFocus={fetchPeople}
            onClick={() => toggle("search")}
            className="inline-flex items-center justify-center gap-1.5 h-11 min-w-11 text-sm font-sans hover:text-[#2c2c2c] max-xl:text-[#2c2c2c] transition-colors cursor-pointer"
          >
            {open === "search" ? <X className="w-5 h-5" aria-hidden="true" /> : <Search className="w-5 h-5" aria-hidden="true" />}
            <span className="hidden xl:inline">Search</span>
          </button>
          <Link
            href={donated}
            aria-current={current(DONATED.href)}
            className="inline-flex items-center gap-1.5 h-11 px-3.5 sm:px-4 rounded-sm bg-[#3f6b4c] hover:bg-[#34593f] text-white text-sm font-semibold font-sans whitespace-nowrap transition-colors"
          >
            <Heart className="w-4 h-4 max-[379px]:hidden" aria-hidden="true" />
            {DONATED.label}
          </Link>
          <button
            ref={menuButton}
            type="button"
            aria-label="Menu"
            aria-expanded={open === "menu"}
            aria-controls="site-menu"
            onClick={() => toggle("menu")}
            className="lg:hidden inline-flex items-center justify-center h-11 w-11 -mr-2 text-[#2c2c2c] cursor-pointer"
          >
            {open === "menu" ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <nav
        id="site-menu"
        aria-label="Menu"
        hidden={open !== "menu"}
        className="lg:hidden absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto bg-[#fdfbf7] border-y border-[#d4c9b0] shadow-[0_12px_24px_rgba(44,34,20,0.12)]"
      >
        <ul className="max-w-7xl mx-auto px-4 sm:px-6 py-2 divide-y divide-[#e8dfc8]">
          {[...MAIN_LINKS, RESOURCES, ABOUT, CLAIM].map(({ label, href, note }) => (
            <li key={href}>
              {/* the logo's page may already be showing, so close the menu either way */}
              <Link href={href} aria-current={current(href)} onClick={() => setPanel(null)} className="group block py-3 font-sans">
                <span className="text-lg font-bold text-[#2c2c2c] decoration-[#3f6b4c] decoration-2 underline-offset-4 group-aria-[current]:underline" style={SERIF}>{label}</span>
                <span className="block text-sm text-[#5f5646]">{note}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div
        id="site-search"
        hidden={open !== "search"}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto bg-[#fdfbf7] border-y border-[#d4c9b0] shadow-[0_12px_24px_rgba(44,34,20,0.12)]"
      >
        {open === "search" && <QuickSearch input={searchInput} onDone={() => setPanel(null)} />}
      </div>
    </header>
  );
}
