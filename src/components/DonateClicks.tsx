"use client";

import { useState } from "react";
import { formatDay } from "@/lib/format";

type Pair = { icon_id: number; icon: string | null; charity_id: number; charity: string | null; week: number; month: number; total: number };
export type Clicks = { pairs: Pair[]; days: { day: string; clicks: number }[] };
type Row = { key: string; name: string; week: number; month: number; total: number };

const VIEWS = ["Athlete", "Charity", "Athlete and charity", "Day"] as const;
type View = (typeof VIEWS)[number];

const athlete = (p: Pair) => (p.icon_id === 0 ? "From the charity's own page" : p.icon ?? "No longer listed");
const charity = (p: Pair) => p.charity ?? "No longer listed";

function group(pairs: Pair[], view: View): Row[] {
  const rows = new Map<string, Row>();
  for (const p of pairs) {
    const [key, name] =
      view === "Athlete" ? [`${p.icon_id}`, athlete(p)]
      : view === "Charity" ? [`${p.charity_id}`, charity(p)]
      : [`${p.icon_id}-${p.charity_id}`, `${athlete(p)} · ${charity(p)}`];
    const row = rows.get(key) ?? { key, name, week: 0, month: 0, total: 0 };
    rows.set(key, { ...row, week: row.week + p.week, month: row.month + p.month, total: row.total + p.total });
  }
  return [...rows.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

const num = "py-2 pl-4 text-right tabular-nums";

// How often Donate buttons were pressed, on the private review page.
export default function DonateClicks({ clicks }: { clicks: Clicks }) {
  const [view, setView] = useState<View>("Athlete");
  if (clicks.pairs.length === 0) return <p className="text-sm">No clicks yet.</p>;
  const rows = group(clicks.pairs, view);
  const sum = (k: "week" | "month" | "total") => clicks.pairs.reduce((n, p) => n + p[k], 0);

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Show clicks by" className="flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <button key={v} type="button" aria-pressed={v === view} onClick={() => setView(v)}
            className={`text-sm px-3 py-1.5 rounded-sm border ${v === view ? "bg-[#2c2c2c] border-[#2c2c2c] text-[#fdfbf7]" : "border-[#d4c9b0] hover:border-[#2c2c2c]"}`}>
            {v}
          </button>
        ))}
      </div>
      {view === "Day" ? (
        <table className="w-full text-sm">
          <thead className="text-[#7a7060]"><tr><th className="py-2 text-left font-normal">Last 30 days</th><th className={`${num} font-normal`}>Clicks</th></tr></thead>
          <tbody className="divide-y divide-[#d4c9b0]">
            {clicks.days.map((d) => <tr key={d.day}><td className="py-2">{formatDay(d.day)}</td><td className={num}>{d.clicks}</td></tr>)}
          </tbody>
        </table>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-[#7a7060]">
            <tr>
              <th className="py-2 text-left font-normal">{view}</th>
              <th className={`${num} font-normal`}>7 days</th><th className={`${num} font-normal`}>30 days</th><th className={`${num} font-normal`}>All time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#d4c9b0]">
            {rows.map((r) => (
              <tr key={r.key}><td className="py-2 break-words">{r.name}</td><td className={num}>{r.week}</td><td className={num}>{r.month}</td><td className={num}>{r.total}</td></tr>
            ))}
            <tr className="font-semibold"><td className="py-2">Total</td><td className={num}>{sum("week")}</td><td className={num}>{sum("month")}</td><td className={num}>{sum("total")}</td></tr>
          </tbody>
        </table>
      )}
    </div>
  );
}
