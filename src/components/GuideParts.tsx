// Building blocks for the text of a guide in src/resources.

import { SERIF } from "@/lib/site";

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-bold leading-snug" style={SERIF}>{title}</h2>
      {children}
    </section>
  );
}

export function Source({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}
