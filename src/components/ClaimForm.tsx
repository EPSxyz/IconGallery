"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronDown } from "lucide-react";
import { FormField, Honeypot } from "@/components/FormField";
import PrivacyNote from "@/components/PrivacyNote";
import { checkMessage, RELATIONSHIP_OPTIONS, sendMessage, SEND_FAILED } from "@/lib/messages";

export default function ClaimForm({ prefill }: { prefill: string }) {
  const [form, setForm] = useState({
    icon_name: prefill,
    relationship: "",
    name: "",
    email: "",
    phone: "",
    verification_url: "",
    message: "",
  });
  const [company, setCompany] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => {
    const { value } = e.target;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((er) => ({ ...er, [key]: "" }));
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const { fields, errors: found } = checkMessage("claim", form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setState("sending");
    setState((await sendMessage("claim", fields, company)) ? "sent" : "failed");
  }

  if (state === "sent") {
    return (
      <div role="status" className="text-center py-8">
        <CheckCircle2 className="w-12 h-12 text-[#4a7c59] mx-auto mb-4" aria-hidden="true" />
        <h2 className="text-xl font-bold text-[#2c2c2c] mb-2" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
          Thank you
        </h2>
        <p className="text-sm text-[#6b6252] font-sans mb-6">
          We have your request. We&apos;ll review it and reply by email with the next steps.
        </p>
        <Link
          href="/"
          className="inline-block text-[11px] tracking-widest uppercase font-sans text-[#6b6252] hover:text-[#2c2c2c] border border-[#d4c9b0] hover:border-[#2c2c2c] px-6 py-3 rounded-sm transition-colors"
        >
          Back to the Directory
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <FormField label="Whose profile is this?" required error={errors.icon_name}>
        {(p) => <input {...p} type="text" value={form.icon_name} onChange={set("icon_name")} />}
      </FormField>
      <FormField label="Your relationship to them" required error={errors.relationship}>
        {({ className, ...p }) => (
          <div className="relative">
            <select {...p} className={`${className} appearance-none pr-8`} value={form.relationship} onChange={set("relationship")}>
              <option value="">Please choose…</option>
              {RELATIONSHIP_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6b6252] pointer-events-none" aria-hidden="true" />
          </div>
        )}
      </FormField>
      <FormField label="Your name" error={errors.name}>
        {(p) => <input {...p} type="text" autoComplete="name" value={form.name} onChange={set("name")} />}
      </FormField>
      <FormField label="Your email" required error={errors.email}>
        {(p) => <input {...p} type="email" autoComplete="email" value={form.email} onChange={set("email")} />}
      </FormField>
      <FormField label="Phone number" error={errors.phone}>
        {(p) => <input {...p} type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} />}
      </FormField>
      <FormField
        label="A link that helps us confirm this"
        hint="For example, an agency, team or foundation page that names you."
        error={errors.verification_url}
      >
        {(p) => <input {...p} type="url" value={form.verification_url} onChange={set("verification_url")} />}
      </FormField>
      <FormField label="What would you like us to update?" error={errors.message}>
        {(p) => <textarea {...p} rows={4} value={form.message} onChange={set("message")} />}
      </FormField>
      <Honeypot value={company} onChange={setCompany} />
      {state === "failed" && <p role="alert" className="text-sm text-[#c0392b] font-sans">{SEND_FAILED}</p>}
      <button
        type="submit"
        disabled={state === "sending"}
        className="w-full bg-[#2c2c2c] hover:bg-[#3a6147] disabled:opacity-60 text-[#fdfbf7] text-[11px] tracking-widest uppercase font-sans py-3.5 rounded-sm transition-colors duration-300"
      >
        {state === "sending" ? "Sending…" : "Send Request"}
      </button>
      <PrivacyNote />
    </form>
  );
}
