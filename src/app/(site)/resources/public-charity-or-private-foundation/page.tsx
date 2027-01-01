import FramedPage from "@/components/FramedPage";
import { Breadcrumb } from "@/components/PageParts";
import ShareButton from "@/components/ShareButton";
import StructuredData from "@/components/StructuredData";
import { CHARITY_TYPES as ARTICLE } from "@/lib/resources";
import { pageMetadata, SERIF } from "@/lib/site";
import { articleData } from "@/lib/structuredData";

export const metadata = pageMetadata(ARTICLE);

const IRS = "https://www.irs.gov/charities-non-profits";
const CODE = "https://www.law.cornell.edu/uscode/text/26";

// Articles by Adler & Colvin, a law firm that focuses on tax-exempt organizations
const AC = "https://www.adlercolvin.com";
const AC_FOUNDATIONS = `${AC}/wp-content/uploads/2017/12/Private-Foundations-What-You-Need-to-Know.pdf`;
const AC_PUBLIC_CHARITY = `${AC}/wp-content/uploads/2017/12/Qualifying-for-PC-Status-509a1-and-509a2-00936453-2xA3536.pdf`;
const AC_EXCESS_BENEFIT = `${AC}/blog/2012/03/22/automatic-excess-benefit-transactions/`;
const AC_SIX_WAYS = `${AC}/wp-content/uploads/2017/12/Fiscal-Sponorship-Six-Ways-To-Do-It-Right-A-Synopsis.pdf`; // their spelling
const AC_SPONSOR_GRANTS = `${AC}/wp-content/themes/adlercolvin/pdf/Model-C-Fiscal-Sponsorship-The-More-Formal-the-Better.pdf`;
const AC_SPONSOR_FAILURE = `${AC}/blog/2012/02/16/doing-right-by-the-projects-fiscal-sponsorship-after-ihc-2/`;
const AC_BILL = `${AC}/blog/2026/08/20/h-r-9721-fiscal-sponsorship-in-the-halls-of-congress/`;

const FURTHER_READING = [
  { title: "Private Foundations: What You Need to Know", by: "Erik Dryburgh, 2012", href: AC_FOUNDATIONS },
  { title: "Qualifying for Public Charity Status", by: "undated", href: AC_PUBLIC_CHARITY },
  { title: "Automatic Excess Benefit Transactions", by: "David A. Levitt, 2012", href: AC_EXCESS_BENEFIT },
  { title: "Fiscal Sponsorship: Six Ways to Do It Right, a Synopsis", by: "Gregory L. Colvin, 1993", href: AC_SIX_WAYS },
  { title: "Model C Fiscal Sponsorship: The More Formal, the Better", by: "Steven R. Chiodini, 2012", href: AC_SPONSOR_GRANTS },
  { title: "Doing Right by the Projects: Fiscal Sponsorship After IHC", by: "Gregory L. Colvin, 2012", href: AC_SPONSOR_FAILURE },
  { title: "H.R. 9721: Fiscal Sponsorship in the Halls of Congress", by: "Wendy Hernandez, 2026", href: AC_BILL },
];

const COMPARISON = [
  {
    topic: "Who usually pays for it",
    charity: "Many sources: fans, companies, events, grants and often the athlete.",
    foundation: "One main source, usually the athlete, a family or a company.",
  },
  {
    topic: "What it usually does",
    charity: "Runs programs, raises money, or both.",
    foundation: "Makes grants to other charities. Some run programs of their own.",
  },
  {
    topic: "Giving as a fan",
    charity: "Usually welcomes gifts from the public.",
    foundation: "May accept gifts, but many don't ask for them.",
  },
  {
    topic: "Business with the athlete",
    charity: "Allowed on terms that are fair to the charity.",
    foundation: "Mostly prohibited, even on fair terms, if the athlete funds or helps run it.",
  },
  {
    topic: "Yearly spending rule",
    charity: "No set percentage for most.",
    foundation: "Most must pay out roughly 5 percent of their investment assets each year.",
  },
  {
    topic: "Yearly public filing",
    charity: "A version of Form 990. Donors' names are generally not made public.",
    foundation: "Form 990-PF. Larger donors' names are public.",
  },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-bold leading-snug" style={SERIF}>{title}</h2>
      {children}
    </section>
  );
}

function Source({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}

// On a phone each topic sits above its two answers. The roles keep it a table for screen readers,
// because changing how a table is laid out can hide that it is one.
function Comparison() {
  const row = "grid grid-cols-2 sm:grid-cols-[9rem_1fr_1fr] border-b border-[#d4c9b0] last:border-b-0";
  const cell = "p-3 sm:p-4 text-left text-sm leading-relaxed";
  return (
    <table role="table" aria-label="Public charities and private foundations compared" className="block border border-[#d4c9b0] rounded-sm">
      <thead role="rowgroup" className="block bg-[#3a2e1e] text-[#fdfbf7]">
        <tr role="row" className="grid grid-cols-2 sm:grid-cols-[9rem_1fr_1fr]">
          <th role="columnheader" className="sr-only sm:not-sr-only"><span className="sr-only">Topic</span></th>
          <th role="columnheader" className={`${cell} font-bold`}>Public charity</th>
          <th role="columnheader" className={`${cell} font-bold`}>Private foundation</th>
        </tr>
      </thead>
      <tbody role="rowgroup" className="block">
        {COMPARISON.map(({ topic, charity, foundation }) => (
          <tr key={topic} role="row" className={row}>
            <th role="rowheader" className={`${cell} col-span-2 sm:col-span-1 font-bold max-sm:pb-0`}>{topic}</th>
            <td role="cell" className={cell}>{charity}</td>
            <td role="cell" className={cell}>{foundation}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function CharityTypesPage() {
  return (
    <>
      <StructuredData data={articleData(ARTICLE)} />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 -mb-8 sm:-mb-16">
        <Breadcrumb href="/resources" label="Resources" current="Guide" />
      </div>
      <FramedPage eyebrow="Updated January 2027" title={ARTICLE.title} wide>
        <article
          className="font-sans text-base leading-relaxed text-[#2c2c2c] space-y-10
            [&_a]:underline [&_a]:underline-offset-2 [&_a]:text-[#3f6b4c] [&_a:hover]:text-[#2c2c2c]
            [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-2"
        >
          <div className="space-y-4">
            <p>
              Many athletes put their name on a &ldquo;foundation.&rdquo; That word can appear in the name of almost any
              kind of charitable organization, so it doesn&apos;t tell you how the organization works. Three terms tell
              you more:
            </p>
            <ul>
              <li><strong>Public charity:</strong> usually supported by many people, and usually open to your gift.</li>
              <li>
                <strong>Private foundation:</strong> usually funded by one person, family or company, and under stricter
                rules, especially about business with the people behind it.
              </li>
              <li>
                <strong>Fiscally sponsored project:</strong> a charitable project that operates through another charity,
                which legally receives your gift.
              </li>
            </ul>
            <p>No one of these is better than the others. They tell you how an organization is set up, not how much good it does.</p>
          </div>

          <Section title="What “tax-exempt” means">
            <p>
              A nonprofit is an organization with no owners to share its profits, generally formed under state law.
              Tax-exempt status is a separate, federal question: a tax-exempt organization generally pays no federal
              income tax on money it earns through its mission.
            </p>
            <p>
              There are <Source href={`${IRS}/types-of-tax-exempt-organizations`}>many kinds of tax-exempt organization</Source>,
              including social welfare groups, trade associations and social clubs. Being tax-exempt does not
              always make a gift deductible. Gifts to{" "}
              <Source href={`${IRS}/other-non-profits/donations-to-section-501c4-organizations`}>social welfare groups</Source>,
              for example, generally are not.
            </p>
            <p>
              Most of the organizations on Fan Funds are the kind described in{" "}
              <Source href={`${IRS}/charitable-organizations/exemption-requirements-501c3-organizations`}>section 501(c)(3)</Source>{" "}
              of the tax code. They must be set up and run for charitable, educational, religious, scientific or similar
              purposes. They can&apos;t take part in political campaigns, and their earnings can&apos;t be used
              to enrich insiders. Gifts to them are generally deductible, within limits.
            </p>
          </Section>

          <Section title="Public charity or private foundation">
            <p>
              Every 501(c)(3) organization is one or the other. The law{" "}
              <Source href={`${IRS}/charitable-organizations/private-foundations`}>treats it as a private foundation</Source>{" "}
              unless it qualifies as a public charity.
            </p>
            <p>
              Some organizations are public charities because of what they are, such as schools, hospitals and churches, or
              because they support another public charity. Others qualify through broad support. They generally need{" "}
              <Source href={`${IRS}/exempt-organizations-annual-reporting-requirements-form-990-schedules-a-and-b-public-charity-support-test`}>
                at least a third of their support from public sources
              </Source>
              , measured over five years, though there are other ways to meet the test. An athlete&apos;s charity that relies too heavily on the
              athlete&apos;s own money can become a private foundation. Under the main test, gifts from any one donor and their
              family{" "}
              <Source href={AC_PUBLIC_CHARITY}>count as public support only up to 2 percent</Source> of the charity&apos;s
              total support. So one large gift from the athlete helps little, while many small gifts from fans can help the
              charity stay public.
            </p>
            <Comparison />
          </Section>

          <Section title="What it means when you give">
            <p>
              <strong>No donate button is not a warning sign.</strong> A private foundation may be funded entirely by the
              athlete and have no need for your gift. Giving to a charity it supports, or one with the same cause, is
              another way to back the athlete&apos;s work.
            </p>
            <p>
              <strong>The tax benefit can differ.</strong> Starting with 2026 gifts, people who don&apos;t itemize can{" "}
              <Source href="https://www.irs.gov/taxtopics/tc506">deduct up to $1,000 in cash gifts</Source>, or $2,000 on a
              joint return. Gifts to most public charities count, and{" "}
              <Source href={`${CODE}/170`}>gifts to most private foundations don&apos;t</Source>. People who itemize can
              generally deduct gifts to either, but{" "}
              <Source href={`${IRS}/tax-exempt-organization-search-deductibility-status-codes`}>
                the yearly limit is lower for most private foundations
              </Source>
              .
            </p>
            <p>
              <strong>Getting something back reduces the deduction.</strong> If you buy a gala ticket or win a signed jersey
              at a charity auction, only the amount you pay above its fair market value can count as a gift.{" "}
              <Source href="https://www.irs.gov/publications/p526">Raffle tickets are not deductible</Source>.
            </p>
          </Section>

          <Section title="Dealing with the athlete">
            <p>
              No 501(c)(3) organization may be run for the{" "}
              <Source href={`${IRS}/charitable-organizations/inurement-private-benefit-charitable-organizations`}>
                private benefit
              </Source>{" "}
              of its founder. Beyond that, the two kinds follow very different rules.
            </p>
            <p>
              <strong>A public charity can do business with the athlete if the terms are fair to the charity.</strong> It
              could rent a gym from the athlete&apos;s company at or below the market rate, or pay the athlete a reasonable
              amount for real work. Good practice is for board members with no stake in the deal to{" "}
              <Source href={`${IRS}/charitable-organizations/rebuttable-presumption-intermediate-sanctions`}>
                approve it in advance, using comparable prices
              </Source>
              . If an insider is overpaid, that person can owe a{" "}
              <Source href={`${CODE}/4958`}>tax on the excess</Source> and have to pay it back.
              Perks that aren&apos;t documented as pay, such as a spouse&apos;s travel,{" "}
              <Source href={AC_EXCESS_BENEFIT}>can be taxed in full</Source> even if they were reasonable.
            </p>
            <p>
              <strong>A private foundation mostly can&apos;t, even on fair terms.</strong> The{" "}
              <Source href={`${CODE}/4941`}>self-dealing rules</Source> cover the foundation&apos;s major donors and
              managers, their close family, and businesses in which those people together hold more than 35 percent. With few exceptions, the
              foundation can&apos;t buy from them, sell to them, rent from them or lend to them, even at a bargain price. For most of
              these deals there is <Source href={AC_FOUNDATIONS}>no exception for paying fair market value</Source>. The main
              exceptions to the ban:
            </p>
            <ul>
              <li>The athlete can give the foundation goods, space or services for free.</li>
              <li>
                The foundation can pay the athlete or a family member reasonable compensation for certain personal services it needs
                to do its charitable work.
              </li>
            </ul>
            <p>
              Take a signed jersey. An athlete can donate one for the foundation to auction, but the foundation
              generally can&apos;t buy one from them, even at a discount. Nor can it generally{" "}
              <Source href="https://www.law.cornell.edu/cfr/text/26/53.4941(d)-2">pay off a binding pledge</Source>{" "}
              the athlete personally made to another charity. Good publicity for the athlete is fine: public recognition alone is
              not self-dealing.
            </p>
            <p>
              These limits follow the athlete&apos;s role. They usually apply to an athlete who founded, funds or helps run
              the organization, and usually not to one who is only an ambassador or supporter.
            </p>
          </Section>

          <Section title="What a fiscal sponsor does">
            <p>
              Starting a charity takes time and paperwork. Instead, an athlete can run a charitable project through an
              existing public charity, called a fiscal sponsor. The sponsor receives the gifts, handles much of the
              administration and is responsible for how the money is used. Often the
              project is{" "}
              <Source href={AC_SIX_WAYS}>a program inside the sponsor</Source>. It can also be a separate organization that
              receives grants from the sponsor.
            </p>
            <p>If an athlete&apos;s charity is fiscally sponsored:</p>
            <ul>
              <li>
                <strong>Your gift legally goes to the sponsor.</strong> The sponsor&apos;s name and tax ID should be on your
                receipt, and the sponsor&apos;s status decides whether the gift is deductible. An unfamiliar name there is
                normal. If you give by check,{" "}
                <Source href={AC_SPONSOR_GRANTS}>make it out to the sponsor</Source>, not the project.
              </li>
              <li>
                <strong>The sponsor has the final say over the money, not the athlete.</strong> It must keep{" "}
                <Source href="https://www.irs.gov/pub/irs-tege/rr68-489.pdf">control and discretion</Source> over how the
                funds are used. It can&apos;t simply pass them along. But it isn&apos;t free to spend them on anything: money
                given for a project is generally{" "}
                <Source href={AC_SPONSOR_FAILURE}>held in trust for that project&apos;s purposes</Source>.
              </li>
              <li>
                <strong>The sponsor&apos;s financial health matters.</strong> The sponsor holds the money, so if it fails, the
                project can lose access to its funds. That has happened, including to projects of{" "}
                <Source href={AC_SPONSOR_FAILURE}>one California sponsor</Source>.
              </li>
              <li>
                <strong>The project&apos;s own finances can be hard to see.</strong> The sponsor&apos;s tax return covers all of
                its work together. In December 2026 the IRS{" "}
                <Source href="https://www.federalregister.gov/documents/2026/12/30/2026-26568/form-990-fiscal-sponsorship-reporting">
                  proposed rules
                </Source>{" "}
                that would require sponsors to report on their sponsored projects. A 2026 House bill{" "}
                <Source href={AC_BILL}>would go further</Source>, taxing sponsors that don&apos;t keep proper control. Neither
                was in effect as of January 2027.
              </li>
              <li>
                <strong>The sponsor may keep a fee.</strong> It is often{" "}
                <Source href={AC_SIX_WAYS}>a percentage of the money raised</Source>, to cover administration. It&apos;s fair to
                ask how much.
              </li>
              <li>
                <strong>Payments to the athlete go through the sponsor.</strong> As a public charity, it can pay the athlete
                only a reasonable amount for something of real value to the charitable work.
              </li>
            </ul>
            <p>
              The categories can overlap. An organization can have its own tax-exempt status and also raise money through a
              fiscal sponsor. The tax ID on the donation page shows which one receives your gift.
            </p>
          </Section>

          <Section title="How to check">
            <ol>
              <li>Find the legal name and tax ID on the donation page or receipt.</li>
              <li>
                Look them up in the{" "}
                <Source href={`${IRS}/search-for-tax-exempt-organizations`}>IRS Tax Exempt Organization Search</Source>. In its
                list of groups eligible for deductible gifts, the code PC means a public charity and PF means a private foundation.
              </li>
              <li>Check the tax return. Private foundations file Form 990-PF. Public charities file another version of Form 990, if they have to file.</li>
              <li>
                Look for &ldquo;fiscally sponsored by,&rdquo; &ldquo;a project of&rdquo; or &ldquo;a program of&rdquo; at the
                foot of the website.
              </li>
            </ol>
            <p>
              On Fan Funds, we name the fiscal sponsor where we know of one, and we say so when we haven&apos;t
              found a way for the public to give to a private foundation.
            </p>
          </Section>

          <Section title="Further reading">
            <p>
              These articles are by attorneys at Adler &amp; Colvin, a San Francisco law firm that focuses on nonprofit and
              tax-exempt organizations. They are written mostly for the people who run them. Some are older, and details such as
              tax rates and deduction limits have since changed.
            </p>
            <ul>
              {FURTHER_READING.map(({ title, by, href }) => (
                <li key={href}><Source href={href}>{title}</Source> ({by})</li>
              ))}
            </ul>
          </Section>

          <div className="border-t border-[#d4c9b0] pt-8 space-y-6">
            <p className="text-sm text-[#6b6252]">
              This guide is a simplified overview of US federal tax rules as of January 2027. The rules have exceptions,
              and state law can add others. It is general information, not legal or tax advice.
            </p>
            <ShareButton title={`${ARTICLE.title} A Fan Funds guide`} />
          </div>
        </article>
      </FramedPage>
    </>
  );
}
