"use client";

import { useId, useState } from "react";
import { FormField, Honeypot } from "@/components/FormField";
import PrivacyNote from "@/components/PrivacyNote";
import { checkMessage, sendMessage, SEND_FAILED } from "@/lib/messages";

export type Honoree = { slug: string; name: string; charities: string[] };

export const greenButton = "w-full bg-[#3f6b4c] hover:bg-[#34593f] disabled:opacity-60 text-white text-base font-semibold font-sans py-3 rounded-sm transition-colors cursor-pointer";

// iPhones draw date fields in their own style, which adds the padding on top of the full width (so the
// box runs into its neighbor) and makes it taller. This turns that off and matches the other fields' height.
const dateBox = "block min-w-0 appearance-none h-[46px] sm:h-[42px] [&::-webkit-date-and-time-value]:text-left";

// The visitor's own date, as a date field wants it
function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

const only = (list: string[] | undefined) => (list?.length === 1 ? list[0] : "");

// The "I donated" fields. With no `charity`, the form asks which one. With `people` instead of a
// `person`, it asks who the gift was for too, starting from `first` if there is one.
export default function DonationForm({
  person,
  charity,
  people,
  first,
  trial,
  onSent,
}: {
  person?: string;
  charity?: string | null;
  people?: Honoree[];
  first?: Honoree;
  trial: boolean;
  onSent: () => void;
}) {
  const peopleId = useId();
  const charitiesId = useId();
  const BLANK = { icon_name: person ?? first?.name ?? "", charity_name: charity ?? only(first?.charities), donated_on: "", amount: "", message: "", email: "" };
  const [form, setForm] = useState(BLANK);
  const [mayEmail, setMayEmail] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [company, setCompany] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<"idle" | "sending" | "failed">("idle");

  const charitiesOf = (name: string) => people?.find((p) => p.name.toLowerCase() === name.trim().toLowerCase())?.charities;
  const suggested = charitiesOf(form.icon_name) ?? [];
  const who = person ?? (form.icon_name.trim() || "the person you name");

  const set = (key: keyof typeof BLANK) => (e: { target: { value: string } }) => {
    const { value } = e.target;
    setForm((f) => {
      const next = { ...f, [key]: value };
      // Someone with a single charity fills it in, unless the visitor has written one of their own.
      if (key === "icon_name" && f.charity_name === only(charitiesOf(f.icon_name))) next.charity_name = only(charitiesOf(value));
      return next;
    });
    setErrors((er) => ({ ...er, [key]: "" }));
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const { fields, errors: found } = checkMessage("donation", { ...form, email_ok: mayEmail ? "yes" : "no" });
    if (found.icon_name && !form.icon_name.trim()) found.icon_name = "Please tell us whose cause it was.";
    if (!confirmed) found.confirmed = "Please tick this box to confirm.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setState("sending");
    if (!(await sendMessage("donation", fields, company))) return setState("failed");
    setState("idle");
    setForm(BLANK);
    setMayEmail(false);
    setConfirmed(false);
    onSent();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
      {person && <p className="text-base text-[#4a3e2e] font-sans">{charity ? `To ${charity}` : `In honor of ${person}`}</p>}
      {people && (
        <FormField label="Whose cause did you support?" required error={errors.icon_name} hint="Start typing a name.">
          {(p) => (
            <>
              <input {...p} type="text" list={peopleId} maxLength={120} autoComplete="off" value={form.icon_name} onChange={set("icon_name")} />
              <datalist id={peopleId}>{people.map((x) => <option key={x.slug} value={x.name} />)}</datalist>
            </>
          )}
        </FormField>
      )}
      {!charity && (
        <FormField label="Charity you gave to" required error={errors.charity_name}>
          {(p) => (
            <>
              <input {...p} type="text" list={charitiesId} maxLength={300} autoComplete="off" value={form.charity_name} onChange={set("charity_name")} />
              <datalist id={charitiesId}>{suggested.map((name) => <option key={name} value={name} />)}</datalist>
            </>
          )}
        </FormField>
      )}
      {/* The two fields share rows, so the boxes stay level when one label wraps on a narrow phone. */}
      <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-start gap-x-3 [&>div]:grid [&>div]:grid-rows-subgrid [&>div]:row-span-3 [&_label]:self-end">
        <FormField label="When" required error={errors.donated_on}>
          {(p) => <input {...p} type="date" className={`${p.className} ${dateBox}`} min="1950-01-01" max={today()} value={form.donated_on} onChange={set("donated_on")} />}
        </FormField>
        <FormField label="How much (US$)" required error={errors.amount}>
          {(p) => <input {...p} type="text" inputMode="decimal" autoComplete="off" value={form.amount} onChange={set("amount")} />}
        </FormField>
      </div>
      <FormField label={`Message for ${who} (optional)`} error={errors.message}>
        {(p) => <textarea {...p} rows={3} placeholder="Say what the cause means to you" value={form.message} onChange={set("message")} />}
      </FormField>
      <div>
        <FormField label="Email (optional)" error={errors.email}>
          {(p) => <input {...p} type="email" autoComplete="email" value={form.email} onChange={set("email")} />}
        </FormField>
        <Tick checked={mayEmail} onChange={(v) => { setMayEmail(v); setErrors((er) => ({ ...er, email: "" })); }}>
          Fan Funds or {who} may email me about my donation or message
        </Tick>
      </div>
      <Tick checked={confirmed} error={errors.confirmed} onChange={(v) => { setConfirmed(v); setErrors((er) => ({ ...er, confirmed: "" })); }}>
        I confirm that I made this donation
      </Tick>
      <Honeypot value={company} onChange={setCompany} />
      {trial && <p className="text-sm text-[#4a3e2e] bg-[#e8dfc8] font-sans px-3 py-2 rounded-sm">This is a preview. Nothing you send here is saved.</p>}
      {state === "failed" && <p role="alert" className="text-sm text-[#c0392b] font-sans">{SEND_FAILED}</p>}
      <button type="submit" disabled={state === "sending"} className={greenButton}>{state === "sending" ? "Sending…" : "Send"}</button>
      <p className="text-xs text-[#6b6252] font-sans leading-relaxed">
        Your amount, email and message never appear on the site. We read every message before passing it on, and we can&apos;t
        promise that {who} will see it.
      </p>
      <PrivacyNote section="donation-notes" />
    </form>
  );
}

export function donationThanks(trial: boolean) {
  return trial
    ? "This is a preview, so nothing was saved. On the live site, your note would now be with us."
    : "We have your note. If you left a message, we'll read it before it goes any further.";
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
