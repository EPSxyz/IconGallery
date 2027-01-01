import Link from "next/link";
import ContactForm from "@/components/ContactForm";
import { ABOUT, BY_SPORT, CLAIM, DONATED, MAIN_LINKS, RESOURCES } from "@/lib/links";

const QUICK_LINKS = [...MAIN_LINKS, BY_SPORT, RESOURCES, ABOUT, DONATED, CLAIM];

const LEGAL_LINKS = [
  { label: "Terms of Use", href: "/terms" },
  { label: "Privacy Policy", href: "/privacy" },
];

function FooterHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[11px] tracking-widest uppercase text-[#6b6252] font-sans mb-3">{children}</h2>;
}

export function Footer() {
  return (
    <footer className="border-t border-[#d4c9b0] bg-[#fdfbf7] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div>
            <p
              className="text-lg font-bold text-[#2c2c2c] mb-2"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              Fan Funds
            </p>
            <p className="text-xs text-[#6b6252] font-sans leading-relaxed">
              A guide to the charities that athletes, coaches and sports broadcasters care about, and how you can support them too.
            </p>
          </div>

          <nav aria-label="Footer">
            <FooterHeading>Explore</FooterHeading>
            <ul>
              {QUICK_LINKS.map(({ label, href }) => (
                <li key={href}>
                  <Link href={href} className="inline-block py-1.5 text-xs text-[#6b6252] hover:text-[#2c2c2c] font-sans transition-colors">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <FooterHeading>Where Our Information Comes From</FooterHeading>
            <p className="text-xs text-[#6b6252] font-sans leading-relaxed">
              Public IRS filings, ProPublica&apos;s Nonprofit Explorer, official websites and published reporting.
            </p>
          </div>

          <div id="get-in-touch" className="scroll-mt-24">
            <FooterHeading>Get in Touch</FooterHeading>
            <p className="text-xs text-[#6b6252] font-sans leading-relaxed mb-3">
              Spotted a mistake, or know someone we should add? We&apos;d love to hear from you.
            </p>
            <ContactForm />
          </div>
        </div>

        <div className="border-t border-[#d4c9b0] mt-10 pt-6 text-center">
          <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-6 mb-2">
            {LEGAL_LINKS.map(({ label, href }) => (
              <Link key={href} href={href} className="py-1.5 text-xs text-[#6b6252] hover:text-[#2c2c2c] underline underline-offset-2 font-sans transition-colors">
                {label}
              </Link>
            ))}
          </nav>
          <p className="text-[11px] text-[#6b6252] font-sans leading-relaxed">
            Fan Funds is an independent project. We are not affiliated with or endorsed by the people, teams, leagues or charities listed here.
          </p>
        </div>
      </div>
    </footer>
  );
}
