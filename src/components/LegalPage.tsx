import type { ReactNode } from "react";
import FramedPage from "@/components/FramedPage";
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
    <FramedPage eyebrow={`Last updated ${LEGAL.updated}`} title={title} wide>
      <div
        className="font-sans text-base leading-relaxed text-[#2c2c2c] space-y-10
          [&_a]:underline [&_a]:underline-offset-2 [&_a]:text-[#3a6147] [&_a:hover]:text-[#2c2c2c]
          [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2"
      >
        <div className="space-y-4">{intro}</div>
        {children}
      </div>
    </FramedPage>
  );
}
