// Building blocks shared by the profile, charity and awards pages.

import Link from "next/link";
import { SERIF } from "@/lib/site";

export function RuledFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="border border-[#d4c9b0]">
      <div className="m-[3px] border border-[#d4c9b0] divide-y divide-[#d4c9b0]">{children}</div>
    </div>
  );
}

export function Breadcrumb({ href, label, current }: { href: string; label: string; current: string }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-xs font-sans text-[#6b6252]">
      <Link href={href} className="inline-block py-1.5 underline underline-offset-2 hover:text-[#2c2c2c]">{label}</Link>
      <span aria-hidden="true" className="mx-2">/</span>
      <span aria-current="page">{current}</span>
    </nav>
  );
}

export function SectionHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[11px] uppercase tracking-widest text-[#6b6252] font-sans mb-4">{children}</h2>;
}

export function PageIntro({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-[#d4c9b0] py-12 text-center px-4">
      <h1 className="text-4xl sm:text-5xl font-bold text-[#2c2c2c] max-w-2xl mx-auto leading-tight" style={SERIF}>{title}</h1>
      <div className="mt-4 text-base text-[#6b6252] font-sans max-w-lg mx-auto leading-relaxed">{children}</div>
    </div>
  );
}
