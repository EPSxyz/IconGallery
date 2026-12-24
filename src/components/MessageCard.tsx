"use client";

import { formatDay, formatGift } from "@/lib/format";
import type { MessageKind } from "@/lib/messages";

export type Message = {
  id: number;
  kind: MessageKind;
  fields: Record<string, string>;
  done: boolean;
  created_at: string;
};

const LABELS: [string, string][] = [
  ["icon_name", "Profile"], ["charity_name", "Charity"], ["donated_on", "Donated on"], ["amount", "Amount"], ["relationship", "Relationship"], ["name", "Name"], ["email", "Email"],
  ["phone", "Phone"], ["verification_url", "Link"], ["message", "Message"],
];

const TITLES: Record<MessageKind, (f: Message["fields"]) => string> = {
  contact: (f) => `Message from ${f.name ?? f.email}`,
  claim: (f) => `Profile claim: ${f.icon_name}`,
  donation: (f) => `Donation note: ${f.icon_name}`,
};
const SUBJECTS: Record<MessageKind, (f: Message["fields"]) => string> = {
  contact: () => "Your message to Fan Funds",
  claim: (f) => `Your Fan Funds profile request: ${f.icon_name}`,
  donation: (f) => `Your gift to ${f.charity_name}`,
};
function shown(key: string, value: string) {
  if (key === "donated_on") return formatDay(value);
  if (key === "amount") return formatGift(value);
  return value;
}

const btn = "text-sm px-4 py-2 rounded-sm border transition-colors";
const solid = `${btn} bg-[#2c2c2c] border-[#2c2c2c] text-[#fdfbf7] hover:bg-[#4a7c59] hover:border-[#4a7c59]`;
const line = `${btn} border-[#d4c9b0] text-[#2c2c2c] hover:border-[#2c2c2c]`;

// One contact, claim or donation message on the private review page. Everything in it was typed by a visitor.
export default function MessageCard({ m, onSet }: { m: Message; onSet: (action: "done" | "reopen" | "delete") => void }) {
  const f = m.fields;
  const link = /^https?:\/\//i.test(f.verification_url ?? "") ? f.verification_url : undefined;
  // donors are emailed only if they said yes
  const mayEmail = !!f.email && (m.kind !== "donation" || f.email_ok === "yes");
  return (
    <article className={`bg-white border border-[#d4c9b0] rounded-sm p-5 space-y-3 ${m.done ? "opacity-70" : ""}`}>
      <h3 className="font-semibold">
        {TITLES[m.kind](f)}
        <span className="font-normal text-sm text-[#7a7060]">
          {" · "}{new Date(m.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}{m.done && " · done"}
        </span>
      </h3>
      <dl className="text-sm space-y-1">
        {LABELS.filter(([k]) => f[k]).map(([k, label]) => (
          <div key={k} className="flex gap-2">
            <dt className="text-[#7a7060] shrink-0">{label}:</dt>
            <dd className="break-words min-w-0 whitespace-pre-wrap">
              {k === "verification_url" && link
                ? <a href={link} target="_blank" rel="noopener noreferrer" className="underline">{link}</a>
                : shown(k, f[k])}
            </dd>
          </div>
        ))}
      </dl>
      {m.kind === "donation" && (
        <p className="text-sm text-[#7a7060]">
          {mayEmail ? "Agreed to be emailed by you or the person they wrote to." : f.email ? "Did not agree to be emailed. Please don't use or share the address." : "Left no email address."}
          {" "}Never pass on the amount.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {mayEmail && <a className={solid} href={`mailto:${encodeURIComponent(f.email)}?subject=${encodeURIComponent(SUBJECTS[m.kind](f))}`}>Reply by email</a>}
        <button className={line} onClick={() => onSet(m.done ? "reopen" : "done")}>{m.done ? "Reopen" : "Mark as done"}</button>
        <button className={line} onClick={() => { if (window.confirm("Delete this message for good?")) onSet("delete"); }}>Delete</button>
      </div>
    </article>
  );
}
