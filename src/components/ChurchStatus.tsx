// Marks charities the IRS classifies as churches, and explains near the foot of the page what that means in law.

import { Landmark } from "lucide-react";
import { SectionHeading } from "@/components/PageParts";
import { churchStatus } from "@/lib/churches";
import { listNames, safeUrl } from "@/lib/format";
import type { Charity } from "@/lib/icons";

type Listed = Pick<Charity, "name" | "ein" | "propublica_url">;

const NOTE = "church-status";

export function ChurchLabel({ c }: { c: Pick<Listed, "ein"> }) {
  const status = churchStatus(c);
  if (!status) return null;
  return (
    <a
      href={`#${NOTE}`}
      className="inline-flex items-center gap-2 border border-[#3a2e1e] bg-[#e8dfc8] hover:bg-[#ddd1b3] text-[#2c2c2c] text-sm font-semibold font-sans leading-snug px-3 py-2 rounded-sm transition-colors"
    >
      <Landmark className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>{status.label} <span className="font-normal underline underline-offset-2">What this means</span></span>
    </a>
  );
}

export function ChurchNote({ charities }: { charities: Listed[] }) {
  const churches = charities.filter(churchStatus);
  if (churches.length === 0) return null;
  return (
    <section id={NOTE} className="scroll-mt-20 px-6 py-8 sm:px-10">
      <SectionHeading>About the church classification</SectionHeading>
      <div className="space-y-3 text-sm text-[#2c2c2c] font-sans leading-relaxed">
        <p>
          IRS records list {listNames(churches.map((c) => c.name))} under{" "}
          <Law section="170" at="b_1_A_i">section 170(b)(1)(A)(i)</Law> of the Internal Revenue Code, which covers
          &ldquo;a church or a convention or association of churches.&rdquo; Under federal tax law, an organization in this class:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>is a public charity, however much or little of its support comes from the public (<Law section="509" at="a_1">section 509(a)(1)</Law>)</li>
          <li>doesn&apos;t have to apply to the IRS to be recognized as tax-exempt (<Law section="508" at="c_1_A">section 508(c)(1)(A)</Law>)</li>
          <li>doesn&apos;t have to file a yearly Form 990 (<Law section="6033" at="a_3_A_i">section 6033(a)(3)(A)(i)</Law>)</li>
        </ul>
        {churches.map((c) => {
          const returns = safeUrl(c.propublica_url);
          return (
            <p key={c.ein}>
              <strong>{c.name}:</strong> {churchStatus(c)!.ownReturn}
              {returns && <> <Source href={returns}>See its tax returns</Source>.</>}
            </p>
          );
        })}
        <p className="text-xs text-[#6b6252]">
          This is a tax classification. It doesn&apos;t describe the organization&apos;s programs. Source:{" "}
          <Source href="https://www.irs.gov/charities-non-profits/exempt-organizations-business-master-file-extract-eo-bmf">IRS master file of exempt organizations</Source>, foundation code 10.
        </p>
      </div>
    </section>
  );
}

function Law({ section, at, children }: { section: string; at: string; children: string }) {
  return <Source href={`https://www.law.cornell.edu/uscode/text/26/${section}#${at}`}>{children}</Source>;
}

function Source({ href, children }: { href: string; children: string }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[#3f6b4c]">{children}</a>;
}
