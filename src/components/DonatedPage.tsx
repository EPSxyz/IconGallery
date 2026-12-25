"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import DonationForm, { donationThanks, type Honoree } from "@/components/DonationForm";

// The form on /donated. A link from an athlete's page names them: /donated?for=<slug>
export default function DonatedPage({ people, trial }: { people: Honoree[]; trial: boolean }) {
  const slug = useSearchParams().get("for");
  const [sent, setSent] = useState(false);
  const thanks = useRef<HTMLDivElement>(null);

  // The thank you is far shorter than the form, so bring it into view.
  useEffect(() => {
    if (!sent) return;
    thanks.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [sent]);

  if (sent) {
    return (
      <div ref={thanks} tabIndex={-1} className="outline-none font-sans text-base text-[#2c2c2c] leading-relaxed">
        <p className="font-semibold">Thank you for giving.</p>
        <p className="mt-1 mb-6 text-[#4a3e2e]">{donationThanks(trial)}</p>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/" className="py-1.5 underline underline-offset-4">Find another athlete</Link>
          <button type="button" onClick={() => setSent(false)} className="py-1.5 underline underline-offset-4 cursor-pointer">Add another donation</button>
        </div>
      </div>
    );
  }
  return <DonationForm key={slug} people={people} first={people.find((p) => p.slug === slug)} trial={trial} onSent={() => setSent(true)} />;
}
