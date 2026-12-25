"use client";

import { useId, useRef, useState } from "react";
import { Heart, X } from "lucide-react";
import DonateLink from "@/components/DonateLink";
import DonationForm, { donationThanks, greenButton } from "@/components/DonationForm";
import { SERIF } from "@/lib/site";

const outline = "w-full border border-[#3a2e1e] text-[#2c2c2c] hover:bg-[#e8dfc8] text-base font-semibold font-sans py-3 rounded-sm transition-colors cursor-pointer";
const small = "flex-1 flex items-center justify-center gap-2 text-[11px] tracking-widest uppercase font-sans py-3 rounded-sm transition-colors duration-200 cursor-pointer";

// Donate opens the charity's site in a new tab and leaves a question here for when they come back.
// Nothing is remembered in the browser: closing the page forgets it.
// With no `charity`, the gift went to one of the visitor's choosing, so the form asks which.
export default function DonateAndTell({ person, charity, donate, trial }: {
  person: string;
  charity: string | null;
  donate: { href: string; charityId: number; iconId?: number } | null;
  trial: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [step, setStep] = useState<"ask" | "form" | "sent">("ask");
  const [started, setStarted] = useState(false); // once shown, the form stays, so closing the box keeps what was typed

  function open(next: "ask" | "form") {
    setStep(next);
    setStarted(true);
    if (!dialog.current?.open) dialog.current?.showModal();
  }

  const title = { ask: "Welcome back. Did you donate?", form: "Tell us about your donation", sent: "Thank you for giving" }[step];

  return (
    <>
      {donate && (
        <DonateLink {...donate} onClick={() => open("ask")} className={`${small} bg-[#3f6b4c] hover:bg-[#34593f] text-white`}>
          <Heart className="w-3.5 h-3.5" aria-hidden="true" />
          Donate
        </DonateLink>
      )}
      <button type="button" onClick={() => open("form")} className={`${small} border border-[#3f6b4c] text-[#34593f] hover:bg-[#3f6b4c] hover:text-white`}>
        I Donated
      </button>

      {/* a sheet at the foot of a phone, a box in the middle of anything wider */}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-0 mt-auto sm:m-auto w-full max-w-none sm:max-w-md max-h-[100dvh] overflow-y-auto overscroll-contain bg-[#fdfbf7] text-[#2c2c2c] border-2 border-[#3a2e1e] max-sm:border-x-0 max-sm:border-b-0 rounded-t-xl sm:rounded-md p-5 sm:p-7 backdrop:bg-[#2c2214]/60"
      >
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label="Close"
          className="absolute top-2 right-2 w-11 h-11 flex items-center justify-center text-[#6b6252] hover:text-[#2c2c2c] cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
        <h3 id={titleId} className="pr-10 text-2xl font-bold leading-tight" style={SERIF}>{title}</h3>

        {step === "ask" && (
          <>
            <p className="mt-2 mb-5 text-base text-[#4a3e2e] font-sans leading-relaxed">
              If you gave to {charity}, tell us about it. You can leave a few words for {person} too.
            </p>
            <div className="space-y-2.5">
              <button type="button" onClick={() => setStep("form")} className={greenButton}>Yes, I donated</button>
              <button type="button" onClick={() => dialog.current?.close()} className={outline}>Not yet</button>
            </div>
          </>
        )}

        {started && (
          <div hidden={step !== "form"} className="mt-1">
            <DonationForm person={person} charity={charity} trial={trial} onSent={() => setStep("sent")} />
          </div>
        )}

        {step === "sent" && (
          <div role="status">
            <p className="mt-2 mb-5 text-base text-[#4a3e2e] font-sans leading-relaxed">
              {donationThanks(trial)}
            </p>
            <button type="button" onClick={() => dialog.current?.close()} className={outline}>Close</button>
          </div>
        )}
      </dialog>
    </>
  );
}
