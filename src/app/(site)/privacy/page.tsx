import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { ContactEmail, Fact, Section } from "@/components/LegalPage";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What Fan Funds collects, why, who can see it, and how to have it corrected or deleted.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={
        <>
          <p>
            You can browse all of Fan Funds without an account and without telling us who you are. We don&apos;t run ads,
            use analytics or advertising trackers, or sell personal information.
          </p>
          <p>
            This policy covers fanfunds.org, which is run by{" "}
            <Fact value={LEGAL.operator} open="legal name of the person or company that runs Fan Funds" />{" "}(&ldquo;Fan
            Funds,&rdquo; &ldquo;we&rdquo; or &ldquo;us&rdquo;). It explains what we do collect, why, and the choices you have.
          </p>
        </>
      }
    >
      <Section id="collect" title="1. What we collect from visitors">
        <ul>
          <li><strong>Contact form:</strong> your name, email address and message.</li>
          <li>
            <strong>Profile claims:</strong> the profile you are asking about, your relationship to that person and your
            email address. You can also choose to give your name, a phone number, a link that helps us confirm who you are,
            and the updates you would like.
          </li>
          <li>
            <strong>Technical information:</strong> like most websites, ours receives your IP address, browser type, the
            page you asked for and the time. Our hosting provider processes this to deliver the site and keep it secure.
          </li>
          <li>
            <strong>Reviewer sign-in:</strong>{" "}the people who help us check entries sign in with an email address. We keep
            that address and a record of their sign-ins and decisions. Visitors don&apos;t need to sign in.
          </li>
        </ul>
        <p>
          What you type in the directory&apos;s search box stays in your browser. Please don&apos;t send us sensitive
          details, such as Social Security numbers, payment information or health records.
        </p>
      </Section>

      <Section id="cookies" title="2. Cookies and tracking">
        <p>
          We don&apos;t set cookies for visitors. If a reviewer signs in, their browser stores what it needs to keep them
          signed in. Because we don&apos;t track you across other websites, the site works the same way whether or not your
          browser sends a &ldquo;Do Not Track&rdquo; or Global Privacy Control signal.
        </p>
      </Section>

      <Section id="use" title="3. How we use it">
        <p>We use personal information to:</p>
        <ul>
          <li>read and answer your message;</li>
          <li>confirm who is claiming a profile, and update that profile;</li>
          <li>correct and improve the directory;</li>
          <li>keep the site running, secure and free of abuse; and</li>
          <li>meet legal obligations and protect legal rights.</li>
        </ul>
        <p>We don&apos;t add you to a mailing list because you contacted us.</p>
      </Section>

      <Section id="share" title="4. Who can see it">
        <p>We don&apos;t sell personal information or share it for advertising. We share it only:</p>
        <ul>
          <li>
            with companies that run the site for us: <a href="https://vercel.com/legal/privacy-policy">Vercel</a>, which
            hosts it, and <a href="https://supabase.com/privacy">Supabase</a>, which provides our database and reviewer sign-in;
          </li>
          <li>when the law requires it, or when we need to protect someone&apos;s safety or legal rights;</li>
          <li>with a new operator, if Fan Funds changes hands, under the promises in this policy; or</li>
          <li>when you ask us to or agree to it.</li>
        </ul>
        <p>If you claim a profile, we may contact the person listed, or their team, to confirm your request.</p>
      </Section>

      <Section id="listed" title="5. If you are listed in the directory">
        <p>
          Our profiles are about public figures and their charitable work. They can include a person&apos;s name, sport or
          profession, the charities they are connected to, how they are involved, and awards for that work. We gather this
          from public sources, such as IRS filings, official websites and published reporting, and we use AI tools to help
          research and check it. We don&apos;t aim to publish private contact details or anything else that isn&apos;t
          relevant to the person&apos;s charitable work.
        </p>
        <p>
          If a profile about you is wrong, or if you have a concern about it, please contact us. You don&apos;t need to claim
          the profile first. Our <Link href="/terms#corrections">Terms of Use</Link> explain how we handle corrections.
        </p>
      </Section>

      <Section id="links" title="6. Donating and other websites">
        <p>
          Donate buttons, filings and source links take you to websites we don&apos;t run. We never receive your payment
          details, and we aren&apos;t told whether you gave. Those websites have their own privacy policies, which are worth
          reading before you share information with them.
        </p>
      </Section>

      <Section id="keep" title="7. How long we keep it, and how we protect it">
        <p>
          We keep messages and claims for as long as we need them to respond, to keep a record of who claimed a profile, and
          to meet legal obligations. You can ask us to delete yours sooner.
        </p>
        <p>
          We limit access to the people who need it and use providers that encrypt data as it travels to and from the site.
          No website can promise perfect security.
        </p>
      </Section>

      <Section id="choices" title="8. Your choices and rights">
        <p>
          Wherever you live, you can ask us what personal information we hold about you, and ask us to correct or delete it.
          The law where you live may give you further rights. We won&apos;t treat you differently for using them.
        </p>
        <p>
          Write to <ContactEmail /> or use the contact form at the foot of the site. We may need to confirm who you are
          first. Sometimes we have to keep certain information, for example when the law requires it, and we will tell you if
          so.
        </p>
      </Section>

      <Section id="children" title="9. Children">
        <p>
          Fans of all ages may browse the directory, but our forms are not meant for children under 13, and we don&apos;t
          knowingly collect their personal information. If you think a child has sent us some, please tell us and we will
          delete it.
        </p>
      </Section>

      <Section id="international" title="10. Visitors outside the United States">
        <p>
          Fan Funds is run for a US audience. If you contact us from elsewhere, your information may be processed in the
          United States and in other countries where our providers operate, where privacy laws may differ from yours.
        </p>
      </Section>

      <Section id="changes" title="11. Changes to this policy">
        <p>
          If we change this policy, we will post the new version here with a new date. If a change significantly affects
          information you have already given us, we will take reasonable steps to let you know.
        </p>
      </Section>

      <Section id="contact" title="12. Contact us">
        <p>For any privacy question or request, use the contact form at the foot of the site or write to <ContactEmail />.</p>
      </Section>
    </LegalPage>
  );
}
