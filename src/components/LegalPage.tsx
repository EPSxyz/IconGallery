import type { ReactNode } from "react";
import { LEGAL } from "@/lib/legal";

const serif = { fontFamily: "var(--font-playfair), Georgia, serif" };

/** A fact from src/lib/legal.ts, or a visible marker while it is still open. */
export function Fact({ value, open }: { value: string | null; open: string }) {
  return value ? <>{value}</> : <mark className="bg-[#f6e7b4] px-1">[To be confirmed: {open}]</mark>;
}

export function ContactEmail() {
  return LEGAL.contactEmail
    ? <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>
    : <Fact value={null} open="contact email" />;
}

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-4">
      <h2 className="text-xl font-semibold text-[#3a2e1e]" style={serif}>{title}</h2>
      {children}
    </section>
  );
}

export default function LegalPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-16 sm:py-24">
      <article
        className="border border-[#d4c9b0] p-6 sm:p-14 font-sans text-base leading-relaxed text-[#2c2c2c]
          [&_a]:underline [&_a]:underline-offset-2 [&_a]:text-[#3a6147] [&_a:hover]:text-[#2c2c2c]
          [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2"
      >
        <h1 className="text-4xl sm:text-5xl font-bold leading-tight mb-3" style={serif}>{title}</h1>
        <p className="text-sm text-[#7a7060] mb-8">Last updated {LEGAL.updated}</p>
        <div className="space-y-4 mb-10">{intro}</div>
        <div className="space-y-10">{children}</div>
      </article>
    </div>
  );
}
