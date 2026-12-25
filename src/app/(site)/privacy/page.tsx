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
            use advertising trackers, or sell personal information. We count presses of our Donate buttons, but not who
            presses them.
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
            <strong>Donation notes:</strong>{" "}if you choose to tell us about a gift you made, the person and charity it was
            for, the date and the amount. You can also add a message for that person, your email address, and your permission
            for us or them to email you.
          </li>
          <li>
            <strong>Technical information:</strong> like most websites, ours receives your IP address, browser type, the
            page you asked for and the time. Our hosting provider processes this to deliver the site and keep it secure.
            When you send a form, we also turn your IP address into a scrambled code to limit spam. We don&apos;t store the
            code with your message, and we clear it once it is more than a day old.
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
        <p>
          When you press a Donate button, we add one to that day&apos;s total for the charity and, if you came from a
          person&apos;s card or profile, for that person. The total doesn&apos;t include your IP address or anything else
          about you, and nothing is stored in your browser.
        </p>
      </Section>

      <Section id="use" title="3. How we use it">
        <p>We use personal information to:</p>
        <ul>
          <li>read and answer your message;</li>
          <li>confirm who is claiming a profile, and update that profile;</li>
          <li>
            keep a record of the support fans tell us about, and pass on messages, as{" "}
            <a href="#donation-notes">section 5</a> explains;
          </li>
          <li>correct and improve the directory;</li>
          <li>keep the site running, secure and free of abuse; and</li>
          <li>meet legal obligations and protect legal rights.</li>
        </ul>
        <p>We don&apos;t add you to a mailing list because you contacted us or told us about a gift.</p>
      </Section>

      <Section id="share" title="4. Who can see it">
        <p>We don&apos;t sell personal information or share it for advertising. We share it only:</p>
        <ul>
          <li>
            with companies that run the site for us: <a href="https://vercel.com/legal/privacy-policy">Vercel</a>, which
            hosts it, and <a href="https://supabase.com/privacy">Supabase</a>, which provides our database and reviewer sign-in;
          </li>
          <li>when the law requires it, or when we need to protect someone&apos;s safety or legal rights;</li>
          <li>with the person you wrote a message for, or their team, as <a href="#donation-notes">section 5</a> explains;</li>
          <li>with a new operator, if Fan Funds changes hands, under the promises in this policy; or</li>
          <li>when you ask us to or agree to it.</li>
        </ul>
        <p>If you claim a profile, we may contact the person listed, or their team, to confirm your request.</p>
      </Section>

      <Section id="donation-notes" title="5. If you tell us about a donation">
        <p>
          Telling us about a gift is always optional, and you can do it without giving your name or email address. Here is what
          happens to what you send:
        </p>
        <ul>
          <li>
            <strong>Your message</strong>{" "}may go to the person it is for, or to their team, along with the charity and the date
            of your gift. We read messages first and may not pass on every one. We don&apos;t publish them on the site.
          </li>
          <li>
            <strong>The amount</strong>{" "}stays with us. We don&apos;t publish it or tell the person how much you gave. We may
            share combined figures that don&apos;t identify anyone, such as the total that fans say they gave to a cause.
          </li>
          <li>
            <strong>Your email address</strong>{" "}is never published. We use it, or give it to the person your message is for or
            their team, only if you tick the box that allows it, and only to contact you about your gift or message. That can
            include a thank-you, such as a gift or other recognition.
          </li>
        </ul>
        <p>
          You can change your mind at any time by writing to <ContactEmail />. We will stop emailing you and, if we have already
          passed your address on, ask the person or their team to stop too. They handle what they receive under their own privacy
          practices. If you didn&apos;t leave an email address, tell us the charity, date and amount so that we can find your note.
        </p>
      </Section>

      <Section id="listed" title="6. If you are listed in the directory">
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

      <Section id="links" title="7. Donating and other websites">
        <p>
          Donate buttons, filings and source links take you to websites we don&apos;t run. We never receive your payment
          details, and we don&apos;t know whether you gave unless you tell us. Those websites have their own privacy policies, which are worth
          reading before you share information with them.
        </p>
      </Section>

      <Section id="keep" title="8. How long we keep it, and how we protect it">
        <p>
          We keep messages, claims and donation notes for as long as we need them to respond, to keep a record of who claimed
          a profile and of the support fans have told us about, and to meet legal obligations. You can ask us to delete yours sooner.
        </p>
        <p>
          We also keep encrypted backup copies so we can recover from a fault. Something we delete can remain in those copies
          for up to about four months before they are deleted too.
        </p>
        <p>
          We limit access to the people who need it and use providers that encrypt data as it travels to and from the site.
          No website can promise perfect security.
        </p>
      </Section>

      <Section id="choices" title="9. Your choices and rights">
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

      <Section id="children" title="10. Children">
        <p>
          Fans of all ages may browse the directory, but our forms are not meant for children under 13, and we don&apos;t
          knowingly collect their personal information. If you think a child has sent us some, please tell us and we will
          delete it.
        </p>
      </Section>

      <Section id="international" title="11. Visitors outside the United States">
        <p>
          Fan Funds is run for a US audience. If you contact us from elsewhere, your information may be processed in the
          United States and in other countries where our providers operate, where privacy laws may differ from yours.
        </p>
      </Section>

      <Section id="changes" title="12. Changes to this policy">
        <p>
          If we change this policy, we will post the new version here with a new date. If a change significantly affects
          information you have already given us, we will take reasonable steps to let you know.
        </p>
      </Section>

      <Section id="contact" title="13. Contact us">
        <p>For any privacy question or request, use the contact form at the foot of the site or write to <ContactEmail />.</p>
      </Section>
    </LegalPage>
  );
}
