"use client";

import { useState } from "react";
import { FormField, Honeypot } from "@/components/FormField";
import PrivacyNote from "@/components/PrivacyNote";
import { checkMessage, sendMessage, SEND_FAILED } from "@/lib/messages";

// `about` names the page a message was sent from, and is added to the top of the message.
export default function ContactForm({ about }: { about?: string }) {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [company, setCompany] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  const set = (key: keyof typeof form, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const { fields, errors: found } = checkMessage("contact", {
      ...form,
      message: about && form.message.trim() ? `About: ${about}\n\n${form.message}` : form.message,
    });
    setErrors(found);
    if (Object.keys(found).length) return;
    setState("sending");
    setState((await sendMessage("contact", fields, company)) ? "sent" : "failed");
  }

  if (state === "sent") {
    return (
      <p role="status" className="text-sm text-[#3a6147] font-sans leading-relaxed">
        Thank you for writing. Your message is with us, and we&apos;ll reply by email if it needs an answer.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      <FormField label="Name" required error={errors.name}>
        {(p) => <input {...p} type="text" autoComplete="name" value={form.name} onChange={(e) => set("name", e.target.value)} />}
      </FormField>
      <FormField label="Email" required error={errors.email}>
        {(p) => <input {...p} type="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} />}
      </FormField>
      <FormField label="Message" required error={errors.message}>
        {(p) => <textarea {...p} rows={3} value={form.message} onChange={(e) => set("message", e.target.value)} />}
      </FormField>
      <Honeypot value={company} onChange={setCompany} />
      {state === "failed" && <p role="alert" className="text-xs text-[#c0392b] font-sans">{SEND_FAILED}</p>}
      <button
        type="submit"
        disabled={state === "sending"}
        className="w-full bg-[#2c2c2c] hover:bg-[#3a6147] disabled:opacity-60 text-[#fdfbf7] text-[11px] tracking-widest uppercase font-sans py-3 rounded-sm transition-colors duration-300"
      >
        {state === "sending" ? "Sending…" : "Send Message"}
      </button>
      <PrivacyNote />
    </form>
  );
}
