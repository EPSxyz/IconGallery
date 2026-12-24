import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { ContactEmail, Fact, Section } from "@/components/LegalPage";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "The terms that apply when you use Fan Funds, including how we source information and how to ask for a correction.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Use"
      intro={
        <>
          <p>
            Fan Funds helps fans find the charities that athletes, coaches and broadcasters support. These terms explain
            what you can expect from us and what we ask of you.
          </p>
          <p>
            They are an agreement between you and <Fact value={LEGAL.operator} open="legal name of the person or company that runs Fan Funds" />,
            the operator of fanfunds.org (&ldquo;Fan Funds,&rdquo; &ldquo;we&rdquo; or &ldquo;us&rdquo;). By using the site, you accept these
            terms. If you don&apos;t agree with them, please don&apos;t use the site.
          </p>
        </>
      }
    >
      <Section id="independence" title="1. We are independent">
        <p>
          Fan Funds is not affiliated with, sponsored by or endorsed by any person, team, league, broadcaster or charity
          listed here, unless a page says so. We use names to identify who and what we are writing about. Names, logos and
          trademarks belong to their owners.
        </p>
        <p>
          A listing describes a public connection between a person and a charity. It does not mean that either has
          approved the listing, and it is not our recommendation of either one. A green badge means that the person or
          their representative has claimed the profile. It does not mean that they endorse Fan Funds.
        </p>
      </Section>

      <Section id="accuracy" title="2. Our information, and its limits">
        <p>
          We build profiles from public sources, such as IRS filings, ProPublica&apos;s Nonprofit Explorer, official
          websites and published reporting. We list sources where we have them. We use AI tools to help research and check
          entries, and a person does not review every entry before it appears.
        </p>
        <p>
          We work to get things right, but profiles can be incomplete, out of date or wrong. Financial figures come from
          past filings and may not reflect a charity&apos;s position today. Please check anything important with the
          charity or the original source before you rely on it.
        </p>
        <p>Nothing on the site is legal, tax, financial or investment advice.</p>
      </Section>

      <Section id="donations" title="3. Donations happen elsewhere">
        <p>
          Fan Funds does not collect, hold or process donations. Our donate links take you to websites run by charities or
          by other organizations, and any gift you make is between you and them. Their own terms and privacy policies apply.
        </p>
        <p>
          Before you give, please confirm that you are on the right website, that the charity is in good standing, and
          whether your gift is tax-deductible. We cannot issue receipts or refunds, and we don&apos;t control how a gift
          is used.
        </p>
        <p>
          If you tell us about a gift you made, please make sure the details are true. We rely on your word and don&apos;t
          confirm gifts with the charity, so our record is not a receipt or proof of a donation. You allow us to pass your
          message on to the person it is for, but we may choose not to, and we can&apos;t promise that they will see it or
          reply. Our <Link href="/privacy#donation-notes">Privacy Policy</Link> explains how we handle these details.
        </p>
      </Section>

      <Section id="corrections" title="4. Corrections and concerns">
        <p>
          If something is wrong, or if you are listed here and have a concern about your profile, please tell us through
          the contact form at the foot of the site or at <ContactEmail />. Include the profile, what should change and, if
          you can, a source. We will review it and correct what we find to be inaccurate.
        </p>
        <p>
          If you believe that something here infringes your copyright or another right, contact us the same way. Tell us
          what the material is, where it appears, what right you hold and how to reach you.
        </p>
      </Section>

      <Section id="claims" title="5. Claiming a profile">
        <p>If you ask to claim a profile, you confirm that:</p>
        <ul>
          <li>you are at least 18;</li>
          <li>you are the person listed, or have their permission to act for them; and</li>
          <li>what you tell us is accurate, and you have the right to share it.</li>
        </ul>
        <p>
          We may ask for proof, and we may decline a request or remove a badge. Claiming a profile lets you suggest
          updates. We still decide what we publish, so that profiles stay accurate and independent.
        </p>
      </Section>

      <Section id="submissions" title="6. What you send us">
        <p>
          You keep any rights you have in what you send us. You allow us to use, edit and publish the facts, corrections
          and profile material you submit, free of charge, to run and improve the directory. This does not cover your
          contact details, which we handle as our <Link href="/privacy">Privacy Policy</Link> describes.
        </p>
      </Section>

      <Section id="use" title="7. Using the site fairly">
        <p>
          You are welcome to read, link to, share and quote Fan Funds, including in news coverage, if you credit us. Facts
          and public records are free for anyone to use. Our own text, design and selection of entries belong to us or to
          those who license them to us, so please ask before you copy a substantial part of the directory.
        </p>
        <p>Please don&apos;t:</p>
        <ul>
          <li>break the law or violate someone else&apos;s rights through the site;</li>
          <li>impersonate anyone, or send us false or misleading information;</li>
          <li>use the site to harass anyone listed here, or to raise money in their name without permission;</li>
          <li>suggest that we, or anyone listed here, endorse you or your product; or</li>
          <li>overload, disrupt or try to get unauthorized access to the site or its data.</li>
        </ul>
        <p>We may block access for anyone who does these things.</p>
      </Section>

      <Section id="links" title="8. Other websites">
        <p>
          We link to websites that we don&apos;t run. We are not responsible for their content, security or practices, and
          a link is not an endorsement.
        </p>
      </Section>

      <Section id="disclaimer" title="9. No warranties">
        <p>
          We offer the site free of charge, &ldquo;as is&rdquo; and &ldquo;as available.&rdquo; To the fullest extent the
          law allows, we make no warranties of any kind, express or implied, including warranties of accuracy,
          merchantability, fitness for a particular purpose and non-infringement. We don&apos;t promise that the site will
          always be available or free of errors.
        </p>
      </Section>

      <Section id="liability" title="10. Limits on liability">
        <p>
          To the fullest extent the law allows, Fan Funds and the people who run it are not liable for any indirect,
          incidental, special, consequential or punitive damages, or for any loss that comes from relying on the site, from
          a donation, or from another website. Our total liability for all claims about the site is limited to US $100.
        </p>
        <p>
          Some places don&apos;t allow some of these limits, so they may not all apply to you. Nothing in these terms limits
          liability that the law does not allow us to limit.
        </p>
      </Section>

      <Section id="indemnity" title="11. If your actions lead to a claim">
        <p>
          If someone brings a claim against us because you broke these terms, sent us false information or violated
          someone&apos;s rights, you agree to cover our resulting losses and reasonable legal costs, to the extent the law
          allows.
        </p>
      </Section>

      <Section id="law" title="12. Governing law and disputes">
        <p>
          Please contact us first, as most concerns can be settled with a conversation. If that doesn&apos;t work, the laws
          of <Fact value={LEGAL.state} open="governing state" /> apply, without regard to its conflict-of-law rules, and
          disputes belong in the state or federal courts located there. If you are a consumer, you keep any protections
          that the law where you live does not let you give up.
        </p>
      </Section>

      <Section id="changes" title="13. Changes and other terms">
        <p>
          We may change the site or these terms. When we change the terms, we will post the new version here with a new
          date, and it will apply from then on. If you keep using the site after that, you accept the new version.
        </p>
        <p>
          If a court finds that part of these terms can&apos;t be enforced, the rest still applies. If we don&apos;t enforce
          a term right away, we can still do so later.
        </p>
      </Section>

      <Section id="contact" title="14. Contact us">
        <p>Questions about these terms are welcome. Use the contact form at the foot of the site, or write to <ContactEmail />.</p>
      </Section>
    </LegalPage>
  );
}
