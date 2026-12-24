import type { Metadata } from "next";
import Link from "next/link";
import { UserCheck } from "lucide-react";
import FramedPage from "@/components/FramedPage";

export const metadata: Metadata = {
  title: "About",
  description: "Why Fan Funds exists, where our information comes from, and how to help us keep it accurate.",
  alternates: { canonical: "/about" },
};

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-xl font-bold pt-2" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
      {children}
    </h2>
  );
}

export default function AboutPage() {
  return (
    <FramedPage eyebrow="About Us" title="The people we cheer for care about something, too." wide>
      <div className="space-y-5 text-[#2c2c2c] font-sans text-base leading-relaxed">
        <p>
          Many athletes, coaches and sports broadcasters give their time, money and names to causes that matter to them.
          Fan Funds brings those causes together in one place, so you can learn what your favorite sports figures care
          about and, if it matters to you too, lend your support.
        </p>

        <Heading>Where the idea came from</Heading>
        <p>
          Fan Funds grew out of Fantasy4, a platform we built for managing fantasy league dues. It set aside part of the
          dues for a charity chosen by the league or its champion. The idea was to turn a game fans love into support for
          the causes athletes champion. Those causes are a bridge between athletes and their fans, and Fan Funds goes
          straight to it.
        </p>

        <Heading>A way to say thank you</Heading>
        <p>
          Maybe a player won you your fantasy league, saved your March Madness bracket or gave you a season to remember.
          Giving to a charity they support is one way to thank them.
        </p>

        <Heading>What you&apos;ll find here</Heading>
        <p>
          Each profile shows the charities a person has founded or supports, what those charities do, and how the person
          is involved. Where a US charity&apos;s tax filings are available, we include key figures and a link to the
          filing. Where we have found a donation page, we link to that as well. Your gift goes straight to the charity:
          Fan Funds never handles donations or takes a share of them.
          Some athletes&apos; foundations don&apos;t take gifts from the public, so we suggest giving to a charity with the same causes instead.
          Every person and every charity has a page of its own that you can share.
        </p>

        <Heading>Where our information comes from</Heading>
        <p>
          We draw on public IRS filings, ProPublica&apos;s Nonprofit Explorer, official websites and published reporting.
          We are working through the directory to add sources to every profile, and you will see them listed wherever we
          have them. If something looks out of date or incorrect, please tell us using the form at the foot of this page.
        </p>

        <Heading>If this is your profile</Heading>
        <p>
          We would be glad to work with you. If you are listed here, or represent someone who is, you can ask to claim the
          profile and tell us what to update. Claimed profiles carry a green badge.
        </p>

        <div className="border-t border-[#d4c9b0] pt-8 mt-8">
          <p className="text-[#6b6252] text-sm mb-6">
            Fan Funds is an independent project. We are not affiliated with or endorsed by any person, team, league or
            charity listed in this directory, and a listing is not a recommendation to give.
          </p>
          <Link
            href="/claim"
            className="inline-flex items-center gap-2 border border-[#2c2c2c] text-[#2c2c2c] hover:bg-[#2c2c2c] hover:text-[#fdfbf7] text-[11px] tracking-widest uppercase font-sans px-6 py-3 rounded-sm transition-colors duration-200"
          >
            <UserCheck className="w-4 h-4" aria-hidden="true" />
            Claim a Profile
          </Link>
        </div>
      </div>
    </FramedPage>
  );
}
