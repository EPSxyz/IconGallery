import { listNames } from "@/lib/format";

export type Run = { id: number; agent: string; job: string; status: string; started_at: string; note: string | null; stats: Record<string, unknown> | null };
export type Settings = { crawl_enabled: boolean; publish_enabled: boolean; refresh_enabled: boolean; slow_at: number };
export type Figures = { last_ok: string | null; last_error: string | null; missing: string[]; mismatches: { charity: string; note: string }[] };
type Switch = "crawl_enabled" | "publish_enabled" | "refresh_enabled";

// The schedules live in the Claude project, not in the database, so change this list when a schedule changes.
const CHECKS: { name: string; when: string; what: string }[] = [
  { name: "Research", when: "Daily, 6 AM", what: "New people and their charities, and anything Gemini or you sent back" },
  { name: "Links", when: "Tuesdays, 2:17 PM", what: "Every donate link, charity website and Charity Navigator link. Once a month, also whether private foundations still take public gifts" },
  { name: "People", when: "Wednesdays, 6:40 PM", what: "A quarter of everyone listed, so each person is checked every four weeks" },
  { name: "Charity standing", when: "Every other Monday, 7:23 PM", what: "Tax-exempt status and new Form 990s" },
  { name: "IRS figures", when: "Every hour", what: "Revenue and assets for a few charities at a time" },
];

const JOBS: Record<string, string> = { crawl: "Research", audit: "Gemini audit", suggest: "Gemini suggestions", refresh: "Monthly full audit" };

const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
const moment = (s: string) => new Date(s).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
// Research is daily, so a day and a half without a run means one was missed.
const isOverdue = (s: string) => Date.now() - new Date(s).getTime() > 36 * 3_600_000;

function outcome(r: Run): string {
  if (r.status === "running") return "Under way";
  if (r.status === "failed") return "Didn't finish";
  const n = (k: string) => Number(r.stats?.[k] ?? 0);
  const parts = [
    n("submitted") && `${count(n("submitted"), "claim")} sent to Gemini`,
    n("published") && `${n("published")} published`,
    n("returned") && `${n("returned")} sent back to Claude`,
    n("to_review") && `${n("to_review")} sent to you`,
  ].filter((p): p is string => Boolean(p));
  return parts.length ? listNames(parts) : "Finished";
}

const card = "bg-white border border-[#d4c9b0] rounded-sm";
const muted = "text-[#7a7060]";
const heading = "text-base font-semibold mb-3";

// How the research is going, on the private review page.
export default function PipelineStatus({ settings, runs, figures, toReview, withGemini, withClaude, queued, originalsLeft, onSwitch, onOpenReview }: {
  settings: Settings;
  runs: Run[];
  figures: Figures | null;
  toReview: number;
  withGemini: number;
  withClaude: number;
  queued: number;
  originalsLeft: number;
  onSwitch: (key: Switch, on: boolean) => void;
  onOpenReview: () => void;
}) {
  const lastResearch = runs.find((r) => r.job === "crawl");
  const lastAudit = runs.find((r) => r.job === "audit" && r.status === "done");

  const alerts = [
    !settings.crawl_enabled && "Research is switched off, so nothing new is being added.",
    !settings.publish_enabled && "Automatic publishing is off, so every claim comes to you first.",
    settings.crawl_enabled && lastResearch && isOverdue(lastResearch.started_at) &&
      `No research has run since ${moment(lastResearch.started_at)}. It pauses when too many runs wait for Gemini, so try the audit first.`,
    toReview > settings.slow_at && `Research batches are half size until ${settings.slow_at} or fewer items wait for you.`,
  ].filter((a): a is string => Boolean(a));

  const switches: [Switch, string, string][] = [
    ["crawl_enabled", "Research and audits", "Off stops both Claude's daily research and the Gemini audit"],
    ["publish_enabled", "Automatic publishing", "Claims Gemini agrees with go live. Off means everything comes to you first"],
  ];
  // Replaced by the weekly checks above. Shown only while it is on, so it can be turned off.
  if (settings.refresh_enabled) {
    switches.push(["refresh_enabled", "Monthly full audit", "Not needed: the checks above already cover this. Untick it and it goes away"]);
  }

  return (
    <div className="space-y-10 text-sm">
      <section>
        <h2 className={heading}>Needs you</h2>
        {alerts.length > 0 && (
          <ul className="mb-3 space-y-2">
            {alerts.map((a) => <li key={a} className="border-l-4 border-[#c0392b] bg-white px-3 py-2">{a}</li>)}
          </ul>
        )}
        <ul className={`${card} divide-y divide-[#d4c9b0]`}>
          <li className="p-4">
            <p className="font-semibold">{toReview > 0 ? `${count(toReview, "item")} to review` : "Nothing to review"}</p>
            {toReview > 0 && <button className="underline mt-1" onClick={onOpenReview}>Open To review</button>}
          </li>
          <li className="p-4">
            <p className="font-semibold">{withGemini > 0 ? `${count(withGemini, "claim")} waiting for the Gemini audit` : "Nothing waiting for the Gemini audit"}</p>
            <p className={`${muted} mt-1`}>
              {withGemini > 0 && "Run /fanfunds-audit in Antigravity. Nothing in this group goes live until then. "}
              {lastAudit && `Last audit: ${moment(lastAudit.started_at)}.`}
            </p>
          </li>
        </ul>
      </section>

      <section>
        <h2 className={heading}>With Claude</h2>
        <ul className="space-y-1">
          <li><strong>{count(queued, "person", "people")}</strong> waiting to be researched</li>
          <li><strong>{count(withClaude, "claim")}</strong> sent back for a second look, first in line at the next run</li>
          {originalsLeft > 0 && <li><strong>{count(originalsLeft, "original entry", "original entries")}</strong> still to be checked</li>}
        </ul>
      </section>

      <section>
        <h2 className={heading}>What gets checked, and when</h2>
        <ul className="divide-y divide-[#d4c9b0] border-y border-[#d4c9b0]">
          {CHECKS.map((c) => (
            <li key={c.name} className="py-3">
              <p className="flex flex-wrap justify-between gap-x-4"><strong>{c.name}</strong><span>{c.when}</span></p>
              <p className={`${muted} mt-0.5`}>{c.what}</p>
            </li>
          ))}
        </ul>
        <p className={`${muted} mt-2`}>Pacific time. Results of the link, people and standing checks are in their threads in the Claude project.</p>
      </section>

      <section>
        <h2 className={heading}>Recent runs</h2>
        {runs.length === 0 && <p className={muted}>None yet.</p>}
        <ul className="divide-y divide-[#d4c9b0]">
          {runs.map((r) => (
            <li key={r.id} className="py-3">
              <p className="flex flex-wrap justify-between gap-x-4"><strong>{JOBS[r.job] ?? r.job}</strong><span className={muted}>{moment(r.started_at)}</span></p>
              <p className={`mt-0.5 ${r.status === "failed" ? "text-[#c0392b]" : ""}`}>{outcome(r)}</p>
              {r.note && (
                <details className="mt-1">
                  <summary className={`${muted} cursor-pointer`}>Notes</summary>
                  <p className="mt-1 whitespace-pre-line break-words">{r.note}</p>
                </details>
              )}
            </li>
          ))}
        </ul>
      </section>

      {figures && (
        <section>
          <h2 className={heading}>IRS figures</h2>
          <p>Last updated: {figures.last_ok ? moment(figures.last_ok) : "not yet"}</p>
          {figures.last_error && <p className="text-[#c0392b]">Last problem: {figures.last_error}</p>}
          {figures.missing.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer">{count(figures.missing.length, "US charity", "US charities")} with no figures</summary>
              <p className={`${muted} mt-1`}>Often normal: small charities file a short notice with no figures, and new ones may not have filed yet.</p>
              <p className="mt-1">{figures.missing.join(", ")}</p>
            </details>
          )}
          {figures.mismatches.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer">{count(figures.mismatches.length, "figure")} that may not match the filing</summary>
              <ul className="mt-1 list-disc pl-5">
                {figures.mismatches.map((m) => <li key={m.charity}>{m.charity}: {m.note}</li>)}
              </ul>
            </details>
          )}
        </section>
      )}

      <section>
        <h2 className={heading}>Switches</h2>
        <div className="space-y-3">
          {switches.map(([k, label, help]) => (
            <label key={k} className="flex items-start gap-3">
              <input type="checkbox" className="mt-1" checked={settings[k]} onChange={(e) => onSwitch(k, e.target.checked)} />
              <span><strong>{label}</strong><br /><span className={muted}>{help}</span></span>
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
