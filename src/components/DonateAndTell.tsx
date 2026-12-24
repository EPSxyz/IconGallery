"use client";

import { useId, useRef, useState } from "react";
import { Heart, X } from "lucide-react";
import { FormField, Honeypot } from "@/components/FormField";
import PrivacyNote from "@/components/PrivacyNote";
import { checkMessage, sendMessage, SEND_FAILED } from "@/lib/messages";
import { SERIF } from "@/lib/site";

const BLANK = { charity_name: "", donated_on: "", amount: "", message: "", email: "" };
const green = "w-full bg-[#3f6b4c] hover:bg-[#34593f] disabled:opacity-60 text-white text-base font-semibold font-sans py-3 rounded-sm transition-colors cursor-pointer";
const outline = "w-full border border-[#3a2e1e] text-[#2c2c2c] hover:bg-[#e8dfc8] text-base font-semibold font-sans py-3 rounded-sm transition-colors cursor-pointer";
const small = "flex-1 flex items-center justify-center gap-2 text-[11px] tracking-widest uppercase font-sans py-3 rounded-sm transition-colors duration-200 cursor-pointer";

// The visitor's own date, as a date field wants it
function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

// Donate opens the charity's site in a new tab and leaves a question here for when they come back.
// Nothing is remembered in the browser: closing the page forgets it.
// With no `charity`, the gift went to one of the visitor's choosing, so the form asks which.
export default function DonateAndTell({ person, charity, href, trial }: { person: string; charity: string | null; href: string | null; trial: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [step, setStep] = useState<"ask" | "form" | "sent">("ask");
  const [form, setForm] = useState(BLANK);
  const [mayEmail, setMayEmail] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [company, setCompany] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<"idle" | "sending" | "failed">("idle");

  const set = (key: keyof typeof BLANK) => (e: { target: { value: string } }) => {
    const { value } = e.target;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((er) => ({ ...er, [key]: "" }));
  };

  function open(next: "ask" | "form") {
    setStep(next);
    if (!dialog.current?.open) dialog.current?.showModal();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const { fields, errors: found } = checkMessage("donation", {
      ...form,
      icon_name: person,
      charity_name: charity ?? form.charity_name,
      email_ok: mayEmail ? "yes" : "no",
    });
    if (!confirmed) found.confirmed = "Please tick this box to confirm.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setState("sending");
    if (!(await sendMessage("donation", fields, company))) return setState("failed");
    setState("idle");
    setStep("sent");
    setForm(BLANK);
    setMayEmail(false);
    setConfirmed(false);
  }

  const title = { ask: "Welcome back. Did you donate?", form: "Tell us about your donation", sent: "Thank you for giving" }[step];

  return (
    <>
      {href && (
        <a href={href} target="_blank" rel="noopener noreferrer" onClick={() => open("ask")} className={`${small} bg-[#3f6b4c] hover:bg-[#34593f] text-white`}>
          <Heart className="w-3.5 h-3.5" aria-hidden="true" />
          Donate
        </a>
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
              <button type="button" onClick={() => setStep("form")} className={green}>Yes, I donated</button>
              <button type="button" onClick={() => dialog.current?.close()} className={outline}>Not yet</button>
            </div>
          </>
        )}

        {step === "form" && (
          <form onSubmit={handleSubmit} className="mt-1 space-y-3.5" noValidate>
            {charity ? (
              <p className="text-base text-[#4a3e2e] font-sans">To {charity}</p>
            ) : (
              <>
                <p className="text-base text-[#4a3e2e] font-sans">In honor of {person}</p>
                <FormField label="Charity you gave to" required error={errors.charity_name}>
                  {(p) => <input {...p} type="text" maxLength={300} autoComplete="off" value={form.charity_name} onChange={set("charity_name")} />}
                </FormField>
              </>
            )}
            <div className="grid grid-cols-[1.3fr_1fr] items-start gap-3">
              <FormField label="When" required error={errors.donated_on}>
                {(p) => <input {...p} type="date" min="1950-01-01" max={today()} value={form.donated_on} onChange={set("donated_on")} />}
              </FormField>
              <FormField label="How much (US$)" required error={errors.amount}>
                {(p) => <input {...p} type="text" inputMode="decimal" autoComplete="off" value={form.amount} onChange={set("amount")} />}
              </FormField>
            </div>
            <FormField label={`Message for ${person} (optional)`} error={errors.message}>
              {(p) => <textarea {...p} rows={3} placeholder="Say what the cause means to you" value={form.message} onChange={set("message")} />}
            </FormField>
            <div>
              <FormField label="Email (optional)" error={errors.email}>
                {(p) => <input {...p} type="email" autoComplete="email" value={form.email} onChange={set("email")} />}
              </FormField>
              <Tick checked={mayEmail} onChange={(v) => { setMayEmail(v); setErrors((er) => ({ ...er, email: "" })); }}>
                Fan Funds or {person} may email me about my donation or message
              </Tick>
            </div>
            <Tick checked={confirmed} error={errors.confirmed} onChange={(v) => { setConfirmed(v); setErrors((er) => ({ ...er, confirmed: "" })); }}>
              I confirm that I made this donation
            </Tick>
            <Honeypot value={company} onChange={setCompany} />
            {trial && <p className="text-sm text-[#4a3e2e] bg-[#e8dfc8] font-sans px-3 py-2 rounded-sm">This is a preview. Nothing you send here is saved.</p>}
            {state === "failed" && <p role="alert" className="text-sm text-[#c0392b] font-sans">{SEND_FAILED}</p>}
            <button type="submit" disabled={state === "sending"} className={green}>{state === "sending" ? "Sending…" : "Send"}</button>
            <p className="text-xs text-[#6b6252] font-sans leading-relaxed">
              Your amount, email and message never appear on the site. We read every message before passing it on, and we can&apos;t
              promise that {person} will see it.
            </p>
            <PrivacyNote section="donation-notes" />
          </form>
        )}

        {step === "sent" && (
          <div role="status">
            <p className="mt-2 mb-5 text-base text-[#4a3e2e] font-sans leading-relaxed">
              {trial
                ? "This is a preview, so nothing was saved. On the live site, your note would now be with us."
                : "We have your note. If you left a message, we'll read it before it goes any further."}
            </p>
            <button type="button" onClick={() => dialog.current?.close()} className={outline}>Close</button>
          </div>
        )}
      </dialog>
    </>
  );
}

function Tick({ checked, error, onChange, children }: { checked: boolean; error?: string; onChange: (v: boolean) => void; children: React.ReactNode }) {
  const id = useId();
  return (
    <div className="mt-2.5">
      <label className="flex gap-2.5 items-start text-sm text-[#2c2c2c] font-sans leading-snug cursor-pointer">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={!!error}
          aria-describedby={error ? id : undefined}
          className="w-5 h-5 shrink-0 accent-[#3f6b4c]"
        />
        <span>{children}</span>
      </label>
      {error && <p id={id} className="mt-1 text-xs text-[#c0392b] font-sans">{error}</p>}
    </div>
  );
}
