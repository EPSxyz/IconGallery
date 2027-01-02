"use client";

import { useState } from "react";

// Answers the owner gave Claude out loud. They decide nothing until the owner applies them here.

export type Answer = {
  item_id: number;
  decision: "approved" | "edited" | "rejected" | "needs_research";
  said: string;
  note: string | null;
  changes: Record<string, unknown> | null;
  saved_at: string;
};
type Row = Answer & { question: string };

const DECISION: Record<Answer["decision"], string> = {
  approved: "Approve",
  edited: "Edit and approve",
  rejected: "Reject",
  needs_research: "Needs more research",
};
const FIELD: Record<string, string> = {
  relationship_type: "Relationship",
  significance: "Shown as",
  charity_name: "Charity",
  donation_url: "Donate link",
  ein: "Tax ID",
  fiscal_sponsor: "Sponsor",
  level: "Award level",
};
const shown = (v: unknown) => (v === null ? "(empty)" : typeof v === "object" ? String((v as { name?: unknown }).name ?? "") : String(v));

export default function SpokenAnswers({ rows, onApply }: { rows: Row[]; onApply: (answers: Answer[]) => Promise<void> }) {
  // keyed by when it was saved, so a changed answer is ticked again
  const key = (r: Answer) => `${r.item_id} ${r.saved_at}`;
  const [left, setLeft] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const chosen = rows.filter((r) => !left.includes(key(r)));
  const apply = async () => {
    setBusy(true);
    await onApply(chosen);
    setBusy(false);
  };
  return (
    <section aria-labelledby="spoken" className="bg-white border-2 border-[#4a7c59] rounded-sm p-5 space-y-4 wrap-anywhere">
      <div>
        <h2 id="spoken" className="text-lg font-semibold">Answers you gave Claude</h2>
        <p className="text-sm text-[#7a7060]">Nothing has changed yet. Untick any that are wrong, then apply the rest.</p>
      </div>
      <ul className="divide-y divide-[#d4c9b0]">
        {rows.map((r) => (
          <li key={key(r)} className="py-3">
            <label className="flex gap-3 text-sm cursor-pointer">
              <input type="checkbox" className="mt-1 size-4 shrink-0 accent-[#4a7c59]" disabled={busy} checked={!left.includes(key(r))}
                onChange={(e) => setLeft(e.target.checked ? left.filter((k) => k !== key(r)) : [...left, key(r)])} />
              <span className="min-w-0 space-y-1">
                <span className="block">{r.question} <strong>{DECISION[r.decision]}</strong></span>
                {Object.entries(r.changes ?? {}).map(([k, v]) => (
                  <span key={k} className="block"><span className="text-[#7a7060]">{FIELD[k] ?? k}:</span> {shown(v)}</span>
                ))}
                {r.note && <span className="block"><span className="text-[#7a7060]">Note for Claude:</span> {r.note}</span>}
                <span className="block text-[#7a7060]">You said: &ldquo;{r.said}&rdquo;</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <button disabled={busy || chosen.length === 0} onClick={apply}
        className="text-sm px-4 py-2 rounded-sm border transition-colors disabled:opacity-50 bg-[#2c2c2c] border-[#2c2c2c] text-[#fdfbf7] hover:bg-[#4a7c59] hover:border-[#4a7c59]">
        {busy ? "Applying…" : chosen.length === 1 ? "Apply this answer" : chosen.length ? `Apply these ${chosen.length} answers` : "Nothing ticked"}
      </button>
    </section>
  );
}
