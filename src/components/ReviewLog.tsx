"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import DonateClicks, { type Clicks } from "@/components/DonateClicks";
import MessageCard, { type Message } from "@/components/MessageCard";
import PhoneAlerts from "@/components/PhoneAlerts";
import { isApp, isIphone, showBadge } from "@/lib/phoneApp";

// Private page. Access is enforced in the database: every ff_* call checks the signed-in email.

type Json = Record<string, unknown>;
type Evidence = { url: string; publisher: string; quote: string; class: string; result: string | null; note: string | null };
type Entry = {
  candidate_id: number;
  kind: "link" | "recognition" | "update";
  payload: Json;
  verdict: string | null;
  audit_note: string | null;
  suggestion: Json | null;
  round: number;
  response: string | null;
  previous: { payload: Json; verdict: string | null; audit_note: string | null } | null;
  current: Json | null;
  evidence: Evidence[];
  question: string;
};
type OpenItem = Entry & { id: number; reasons: string[]; recommendation: string; created_at: string };
type Decided = { id: number; question: string; status: string; note: string | null; decided_at: string; can_undo: boolean };
type Spot = Entry & { spot_result: "ok" | "wrong" | null };
type Run = { id: number; agent: string; job: string; status: string; started_at: string; note: string | null; stats: Json | null };
type Settings = { crawl_enabled: boolean; publish_enabled: boolean; refresh_enabled: boolean; batch_size: number; refresh_size: number };
type Figures = { last_ok: string | null; last_error: string | null; missing: string[]; mismatches: { charity: string; note: string }[] };
type Data = { open: OpenItem[]; decided: Decided[]; spot: Spot[]; runs: Run[]; settings: Settings; funnel: Record<string, number>; with_claude: number; with_gemini: number; existing: { total: number; left: number }; figures: Figures | null };

const REASONS: Record<string, string> = {
  few_sources: "Only one news source, or none that held up",
  models_disagree: "Claude and Gemini disagree",
  sources_conflict: "Sources conflict",
  identity_uncertain: "Might be the wrong person",
  needs_primary: "Big claim without an official source",
  charity_status: "Charity may be closed, renamed or revoked",
  changes_live: "Changes something already on the site",
  ein_uncertain: "Not sure the tax ID is the right organization",
  unverified: "Neither model could verify this live entry",
  dry_run: "Passed. Publishes when automatic publishing is on",
};
const RELATIONSHIPS = ["Founder", "Fiscally sponsored program", "Ambassador", "Supporter"];
const RESULT: Record<string, string> = {
  supported: "Gemini: supports it",
  not_supported: "Gemini: doesn't say this",
  unreachable: "Gemini: couldn't open it",
};

const get = (o: unknown, path: string): string => {
  const v = path.split(".").reduce<unknown>((a, k) => (a && typeof a === "object" ? (a as Json)[k] : undefined), o);
  return v === null || v === undefined ? "" : String(v);
};
const httpUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : undefined);
const day = (s: string) => new Date(s).toLocaleDateString(undefined, { month: "short", day: "numeric" });

const btn = "text-sm px-4 py-2 rounded-sm border transition-colors disabled:opacity-50";
const solid = `${btn} bg-[#2c2c2c] border-[#2c2c2c] text-[#fdfbf7] hover:bg-[#4a7c59] hover:border-[#4a7c59]`;
const line = `${btn} border-[#d4c9b0] text-[#2c2c2c] hover:border-[#2c2c2c]`;
const input = "w-full bg-white border border-[#d4c9b0] rounded-sm px-3 py-2 text-sm focus:outline-none focus:border-[#2c2c2c]";

function proposed(e: Entry): [string, string][] {
  const p = e.payload;
  if (e.kind === "update") {
    return Object.entries((p.changes ?? {}) as Json).map(([k, v]) => [k.replace(/_/g, " "), v === null ? "(empty)" : String(v)]);
  }
  const rows: [string, string][] = [
    ["Icon", [get(p, "icon.name"), get(p, "icon.subcategory") || get(p, "icon.category")].filter(Boolean).join(" · ")],
  ];
  if (e.kind === "recognition") {
    rows.push(["Award", `${get(p, "recognition.name")}, ${get(p, "year")} ${get(p, "level")}`]);
    rows.push(["For", get(p, "charity.name")]);
  } else {
    rows.push(["Charity", get(p, "charity.name")], ["Relationship", get(p, "relationship_type")]);
    rows.push(["Sponsor", get(p, "charity.fiscal_sponsor.name")], ["Shown as", get(p, "significance")]);
    rows.push(["Donate link", get(p, "charity.donation_url")], ["Tax ID", get(p, "charity.ein")]);
  }
  return rows.filter(([, v]) => v);
}

function current(e: Entry): [string, string][] {
  if (!e.current) return [];
  const keys = e.kind === "update" ? Object.keys((e.payload.changes ?? {}) as Json) : ["relationship_type", "significance"];
  return keys.map((k) => [k.replace(/_/g, " "), get(e.current, k) || "(empty)"]);
}

function Rows({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold text-[#7a7060] mb-1.5">{title}</p>
      <dl className="text-sm space-y-1">
        {rows.map(([k, v]) => (
          <div key={k} className="flex gap-2">
            <dt className="text-[#7a7060] shrink-0 capitalize">{k}:</dt>
            <dd className="break-words min-w-0">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function EvidenceList({ items }: { items: Evidence[] }) {
  return (
    <ul className="space-y-3">
      {items.map((x) => (
        <li key={x.url + x.quote} className="text-sm border-l-2 border-[#d4c9b0] pl-3">
          <p className="italic">&ldquo;{x.quote}&rdquo;</p>
          <p className="text-[#7a7060] mt-1">
            <a href={httpUrl(x.url)} target="_blank" rel="noopener noreferrer" className="underline text-[#2c2c2c]">{x.publisher}</a>
            {" · "}{x.class === "primary" ? "official source" : x.class === "news" ? "news" : "other source"}
            {x.result && <> · {RESULT[x.result]}</>}
            {x.note && <> · {x.note}</>}
          </p>
        </li>
      ))}
    </ul>
  );
}

function ItemCard({ item, onDecide }: { item: OpenItem; onDecide: (id: number, decision: string, note: string, changes?: Json) => Promise<void> }) {
  const s = item.suggestion;
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [form, setForm] = useState({
    relationship_type: get(s, "relationship_type") || get(item.payload, "relationship_type"),
    significance: get(s, "significance") || get(item.payload, "significance"),
    charity_name: get(item.payload, "charity.name"),
    donation_url: get(item.payload, "charity.donation_url"),
    sponsor: get(item.payload, "charity.fiscal_sponsor.name"),
  });
  const act = async (decision: string, changes?: Json) => {
    setBusy(true);
    await onDecide(item.id, decision, note, changes);
    setBusy(false);
  };
  const saveEdit = () => {
    const c: Json = {
      relationship_type: form.relationship_type,
      significance: form.significance || null,
      charity_name: form.charity_name,
      donation_url: form.donation_url || null,
    };
    if (form.relationship_type === "Fiscally sponsored program") {
      const old = item.payload.charity as Json | undefined;
      const same = get(old, "fiscal_sponsor.name") === form.sponsor;
      c.fiscal_sponsor = form.sponsor ? (same ? old?.fiscal_sponsor : { name: form.sponsor }) : null;
    } else {
      c.fiscal_sponsor = null;
    }
    return act("edited", c);
  };
  const now = current(item);

  return (
    <article className="bg-white border border-[#d4c9b0] rounded-sm p-5 space-y-4 wrap-anywhere">
      <header>
        <h3 className="text-lg font-semibold leading-snug">{item.question}</h3>
        <ul className="flex flex-wrap gap-2 mt-2">
          {item.reasons.map((r) => (
            <li key={r} className="text-xs bg-[#f1e9d6] px-2 py-1 rounded-sm">{REASONS[r] ?? r}</li>
          ))}
        </ul>
      </header>

      <div className="grid sm:grid-cols-2 gap-5">
        {now.length > 0 && <Rows title="On the site now" rows={now} />}
        <Rows title="Proposed" rows={proposed(item)} />
        <div>
          <p className="text-xs font-semibold text-[#7a7060] mb-1.5">Gemini&apos;s check</p>
          <p className="text-sm">
            {item.verdict === "agree" ? "Agrees" : item.verdict === "disagree" ? "Disagrees" : "Not sure"}
            {item.audit_note && `: ${item.audit_note}`}
          </p>
          {s && (
            <p className="text-sm mt-1">
              Suggests: {Object.entries(s).map(([k, v]) => `${k.replace(/_/g, " ")} "${typeof v === "object" ? JSON.stringify(v) : v}"`).join(", ")}
            </p>
          )}
        </div>
      </div>

      <EvidenceList items={item.evidence} />

      {(item.previous || item.response) && (
        <div className="text-sm bg-[#faf6ec] border border-[#d4c9b0] rounded-sm p-3 space-y-1">
          <p className="text-xs font-semibold text-[#7a7060]">What happened first</p>
          {item.previous && (
            <p>
              Claude proposed {get(item.previous.payload, "relationship_type") || "this"}
              {get(item.previous.payload, "significance") && `: "${get(item.previous.payload, "significance")}"`}.{" "}
              {item.previous.audit_note && `Gemini said: ${item.previous.audit_note}`}
            </p>
          )}
          {item.response && <p>Claude answered: {item.response}</p>}
        </div>
      )}

      <p className="text-sm"><span className="text-[#7a7060]">Recommended:</span> <strong>{item.recommendation}</strong> <span className="text-[#7a7060]">· flagged {day(item.created_at)}</span></p>

      {editing && (
        <div className="grid sm:grid-cols-2 gap-3 border-t border-[#d4c9b0] pt-4">
          <label className="text-sm">Relationship
            <select className={input} value={form.relationship_type} onChange={(e) => setForm({ ...form, relationship_type: e.target.value })}>
              {RELATIONSHIPS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
          {form.relationship_type === "Fiscally sponsored program" && (
            <label className="text-sm">Sponsor charity
              <input className={input} value={form.sponsor} onChange={(e) => setForm({ ...form, sponsor: e.target.value })} />
            </label>
          )}
          <label className="text-sm">Charity name
            <input className={input} value={form.charity_name} onChange={(e) => setForm({ ...form, charity_name: e.target.value })} />
          </label>
          <label className="text-sm">Donate link
            <input className={input} type="url" value={form.donation_url} onChange={(e) => setForm({ ...form, donation_url: e.target.value })} />
          </label>
          <label className="text-sm sm:col-span-2">Description of the involvement
            <input className={input} value={form.significance} onChange={(e) => setForm({ ...form, significance: e.target.value })} />
          </label>
        </div>
      )}

      <label className="block text-sm">Note (optional; Claude sees it if you ask for more research)
        <input className={input} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="flex flex-wrap gap-2">
        {editing ? (
          <>
            <button className={solid} disabled={busy || !form.charity_name} onClick={saveEdit}>Save and approve</button>
            <button className={line} disabled={busy} onClick={() => setEditing(false)}>Cancel edit</button>
          </>
        ) : (
          <>
            <button className={solid} disabled={busy} onClick={() => act("approved")}>Approve</button>
            {item.kind === "link" && <button className={line} disabled={busy} onClick={() => setEditing(true)}>Edit and approve</button>}
          </>
        )}
        <button className={line} disabled={busy} onClick={() => act("rejected")}>Reject</button>
        <button className={line} disabled={busy} onClick={() => act("needs_research")}>Needs more research</button>
      </div>
    </article>
  );
}

function SignIn({ db }: { db: SupabaseClient }) {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [code, setCode] = useState("");
  const [codeMsg, setCodeMsg] = useState("");
  // An iPhone opens email links in the browser, which doesn't share its sign-in with the app, so the app takes a code.
  const needsCode = isIphone() && isApp();
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("Sending…");
    const { error } = await db.auth.signInWithOtp({ email, options: { emailRedirectTo: `${window.location.origin}/review` } });
    setMsg(error ? `Couldn't send the link: ${error.message}` : "Check your email for a sign-in link.");
  };
  const signInWithCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCodeMsg("Signing in…");
    const { error } = await db.auth.refreshSession({ refresh_token: code.trim() });
    if (error) setCodeMsg("That code has been used or isn't complete. Get a new one in your browser.");
  };
  if (needsCode) {
    return (
      <form onSubmit={signInWithCode} className="max-w-sm mx-auto mt-16 space-y-4">
        <h1 className="text-2xl font-semibold">Review log</h1>
        <p className="text-sm">Paste the code you copied in your browser. You only need to do this once.</p>
        <label className="block text-sm">App code
          <input className={input} required autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        <button className={solid}>Sign in</button>
        <p className="text-sm" role="status">{codeMsg}</p>
        <p className="text-sm text-[#7a7060]">No code? Open fanfunds.org/review in Safari, sign in, and tap &quot;Set up the app&quot; on the Messages tab.</p>
      </form>
    );
  }
  return (
    <form onSubmit={send} className="max-w-sm mx-auto mt-24 space-y-4">
      <h1 className="text-2xl font-semibold">Review log</h1>
      <label className="block text-sm">Email
        <input className={input} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <button className={solid}>Email me a sign-in link</button>
      <p className="text-sm" role="status">{msg}</p>
    </form>
  );
}

// Hands this browser's sign-in to the Home Screen app. A sign-in can't be shared, so the browser gives its own up.
function MoveToApp({ code, onCopied, onCancel }: { code: string; onCopied: () => void; onCancel: () => void }) {
  const [step, setStep] = useState<"start" | "copied" | "manual">("start");
  const [copied, setCopied] = useState(""); // kept, because the sign-in it came from is forgotten next
  const copy = async () => {
    let next: "copied" | "manual" = "copied";
    try { await navigator.clipboard.writeText(code); } catch { next = "manual"; }
    setCopied(code);
    setStep(next);
    onCopied();
  };
  return (
    <div className="max-w-sm mx-auto mt-16 space-y-4 text-sm">
      <h1 className="text-2xl font-semibold">Set up the app</h1>
      {step === "start" ? (
        <>
          <p>This copies a code that signs the app in, and signs you out here. The code works once, so don&apos;t share it.</p>
          <div className="flex flex-wrap gap-2">
            <button className={solid} onClick={copy}>Copy the code</button>
            <button className={line} onClick={onCancel}>Cancel</button>
          </div>
        </>
      ) : (
        <>
          {step === "copied" ? <p><strong>Code copied.</strong> Now:</p> : (
            <label className="block">Copy this code, then follow the steps below.
              <input className={input} readOnly value={copied} onFocus={(e) => e.target.select()} />
            </label>
          )}
          <ol className="list-decimal pl-5 space-y-2">
            <li>Tap the Share button, then <strong>Add to Home Screen</strong>, then Add.</li>
            <li>Open <strong>FF Review</strong> from your Home Screen and paste the code.</li>
            <li>On the Messages tab, tap <strong>Turn on alerts</strong> and allow notifications.</li>
          </ol>
        </>
      )}
    </div>
  );
}

// The library's usual name for it, spelled out because moving to the app needs it
const signInKey = (url: string) => `sb-${new URL(url).hostname.split(".")[0]}-auth-token`;

const TABS = ["To review", "Messages", "Donate clicks", "Spot check", "Decided", "Pipeline"] as const;

export default function ReviewLog({ url, anonKey }: { url: string; anonKey: string }) {
  const db = useMemo(() => (url && anonKey ? createClient(url, anonKey, { auth: { storageKey: signInKey(url) } }) : null), [url, anonKey]);
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [data, setData] = useState<Data | null>(null);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [messagesError, setMessagesError] = useState("");
  const [clicks, setClicks] = useState<Clicks | null>(null);
  const [clicksError, setClicksError] = useState("");
  const [error, setError] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]>(() => (typeof window !== "undefined" && window.location.hash === "#messages" ? "Messages" : "To review"));
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    if (!db) return;
    const { data: sub } = db.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, [db]);

  const call = useCallback(async (fn: string, args?: Json) => {
    const { data: out, error: err } = await db!.rpc(fn, args);
    if (err) throw new Error(err.message);
    return out;
  }, [db]);

  // Messages and clicks are kept apart from the review list so a problem with them can't hide the review queue.
  const loadMessages = useCallback(() =>
    call("ff_messages").then((d) => { setMessages(d as Message[]); setMessagesError(""); }, (e: Error) => setMessagesError(e.message)), [call]);

  const loadClicks = useCallback(() =>
    call("ff_donate_clicks").then((d) => { setClicks(d as Clicks); setClicksError(""); }, (e: Error) => setClicksError(e.message)), [call]);

  const load = useCallback(() =>
    call("ff_review_list").then((d) => setData(d as Data), (e: Error) =>
      setError(e.message === "not a reviewer" ? "This email isn't on the reviewer list." : e.message)), [call]);

  const userId = session?.user.id;
  useEffect(() => { if (userId) { void load(); void loadMessages(); void loadClicks(); } }, [userId, load, loadMessages, loadClicks]);

  // An app stays open in the background, so catch up when it comes back or when an alert is tapped.
  useEffect(() => {
    if (!userId) return;
    const back = () => { if (document.visibilityState === "visible") { void load(); void loadMessages(); } };
    const tapped = (e: MessageEvent) => { if (e.data === "messages") { setTab("Messages"); void loadMessages(); } };
    document.addEventListener("visibilitychange", back);
    navigator.serviceWorker?.addEventListener("message", tapped);
    return () => {
      document.removeEventListener("visibilitychange", back);
      navigator.serviceWorker?.removeEventListener("message", tapped);
    };
  }, [userId, load, loadMessages]);

  const run = async (fn: string, args: Json) => {
    setError("");
    try { await call(fn, args); await load(); } catch (e) { setError((e as Error).message); }
  };

  const setMessage = async (id: number, action: string) => {
    try { await call("ff_message_set", { p_id: id, p_action: action }); await loadMessages(); } catch (e) { setMessagesError((e as Error).message); }
  };
  const waiting = messages?.filter((m) => !m.done).length ?? 0;
  useEffect(() => { if (messages) showBadge(waiting); }, [messages, waiting]);

  // Forget the sign-in here without ending it, because the app is about to use it.
  const forgetSignIn = () => {
    void db?.auth.stopAutoRefresh();
    window.localStorage.removeItem(signInKey(url));
  };

  if (!db) return <p className="p-10">The database settings are missing on this deployment.</p>;
  if (session === undefined) return <p className="p-10">Loading…</p>;
  if (moving) return <main className="px-4"><MoveToApp code={session?.refresh_token ?? ""} onCopied={forgetSignIn} onCancel={() => setMoving(false)} /></main>;
  if (!session) return <main className="px-4"><SignIn db={db} /></main>;

  const st = data?.settings;
  return (
    <main className="max-w-4xl w-full mx-auto px-4 py-10">
      <div className="flex items-baseline justify-between gap-4 mb-6">
        <h1 className="text-2xl font-semibold">Review log</h1>
        <button className="text-sm underline text-[#7a7060]" onClick={() => db.auth.signOut()}>Sign out</button>
      </div>
      {error && <p role="alert" className="mb-5 text-sm border border-[#c0392b] text-[#c0392b] rounded-sm p-3">{error}</p>}
      {data && st && (
        <>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 border-b border-[#d4c9b0] mb-6">
            {TABS.map((t) => (
              <button key={t} aria-current={tab === t} onClick={() => setTab(t)}
                className={`pb-2 text-sm border-b-2 -mb-px ${tab === t ? "border-[#2c2c2c] font-semibold" : "border-transparent text-[#7a7060]"}`}>
                {t}{t === "To review" && ` (${data.open.length})`}{t === "Messages" && waiting > 0 && ` (${waiting})`}
              </button>
            ))}
          </nav>

          {tab === "To review" && (
            <div className="space-y-5">
              {data.open.length === 0 && <p className="text-sm text-[#7a7060]">Nothing waiting for you.{data.with_claude > 0 && ` ${data.with_claude} with Claude for a second look.`}</p>}
              {data.open.map((it) => (
                <ItemCard key={it.id} item={it} onDecide={(id, decision, note, changes) =>
                  run("ff_review_decide", { p_item: id, p_decision: decision, p_note: note || null, p_changes: changes ?? null })} />
              ))}
            </div>
          )}

          {tab === "Messages" && (
            <div className="space-y-5">
              <p className="text-sm text-[#7a7060]">From the contact, claim and &quot;I donated&quot; forms. Only you can see these.</p>
              <PhoneAlerts call={call} onMoveToApp={() => setMoving(true)} />
              {messagesError && <p role="alert" className="text-sm text-[#c0392b]">Something went wrong with messages: {messagesError}</p>}
              {messages?.length === 0 && <p className="text-sm">No messages yet.</p>}
              {messages?.map((m) => <MessageCard key={m.id} m={m} onSet={(action) => void setMessage(m.id, action)} />)}
            </div>
          )}

          {tab === "Donate clicks" && (
            <div className="space-y-5">
              <p className="text-sm text-[#7a7060]">How often each Donate button was pressed. Repeat presses count, and a press doesn&apos;t mean someone gave.</p>
              {clicksError && <p role="alert" className="text-sm text-[#c0392b]">Something went wrong with the counts: {clicksError}</p>}
              {clicks && <DonateClicks clicks={clicks} />}
            </div>
          )}

          {tab === "Spot check" && (
            <div className="space-y-5">
              <p className="text-sm text-[#7a7060]">Five random entries that published without you. If any are wrong, the rules are too loose.</p>
              {data.spot.length === 0 && <p className="text-sm">Nothing has published automatically in the past week.</p>}
              {data.spot.map((e) => (
                <article key={e.candidate_id} className="bg-white border border-[#d4c9b0] rounded-sm p-5 space-y-4">
                  <h3 className="font-semibold">{e.question}</h3>
                  <EvidenceList items={e.evidence} />
                  {e.spot_result ? <p className="text-sm">You marked this {e.spot_result === "ok" ? "correct" : "wrong, and it was removed"}.</p> : (
                    <div className="flex flex-wrap gap-2">
                      <button className={solid} onClick={() => run("ff_spot", { p_candidate: e.candidate_id, p_ok: true })}>Looks right</button>
                      <button className={line} onClick={() => run("ff_spot", { p_candidate: e.candidate_id, p_ok: false })}>Wrong, remove it</button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}

          {tab === "Decided" && (
            <ul className="divide-y divide-[#d4c9b0]">
              {data.decided.length === 0 && <li className="text-sm text-[#7a7060]">No decisions yet.</li>}
              {data.decided.map((d) => (
                <li key={d.id} className="py-3 flex items-start justify-between gap-4 text-sm">
                  <div>
                    <p>{d.question}</p>
                    <p className="text-[#7a7060]">{d.status.replace("_", " ")} · {day(d.decided_at)}{d.note && ` · ${d.note}`}</p>
                  </div>
                  {d.can_undo && <button className="underline shrink-0" onClick={() => run("ff_review_undo", { p_item: d.id })}>Undo</button>}
                </li>
              ))}
            </ul>
          )}

          {tab === "Pipeline" && (
            <div className="space-y-8 text-sm">
              <div className="space-y-3">
                {([
                  ["crawl_enabled", "Daily runs", "Claude and Gemini work when their schedules fire"],
                  ["publish_enabled", "Automatic publishing", "Off means everything comes to you first"],
                  ["refresh_enabled", "Monthly full audit", "Runs on Claude's first rest day on or after the 15th"],
                ] as const).map(([k, label, help]) => (
                  <label key={k} className="flex items-start gap-3">
                    <input type="checkbox" className="mt-1" checked={st[k]} onChange={(e) => run("ff_settings", { p: { [k]: e.target.checked } })} />
                    <span><strong>{label}</strong><br /><span className="text-[#7a7060]">{help}</span></span>
                  </label>
                ))}
              </div>
              <ul className="space-y-1">
                <li>Existing entries checked: <strong>{data.existing.total - data.existing.left} of {data.existing.total}</strong></li>
                <li>Waiting for Gemini: <strong>{data.with_gemini}</strong></li>
                <li>Sent back to Claude: <strong>{data.with_claude}</strong></li>
                <li>Icons waiting to be researched: <strong>{data.funnel.pending ?? 0}</strong></li>
              </ul>
              {data.figures && (
                <div>
                  <h2 className="font-semibold mb-2">IRS figures</h2>
                  <p>Last updated: {data.figures.last_ok ? new Date(data.figures.last_ok).toLocaleString() : "not yet"}</p>
                  {data.figures.last_error && <p className="text-[#c0392b]">Last problem: {data.figures.last_error}</p>}
                  {data.figures.missing.length > 0 && <p>US charities with no figures: {data.figures.missing.join(", ")}</p>}
                  {data.figures.mismatches.length > 0 && (
                    <ul className="mt-2 list-disc pl-5">
                      {data.figures.mismatches.map((m) => <li key={m.charity}>{m.charity}: {m.note}</li>)}
                    </ul>
                  )}
                </div>
              )}
              <div>
                <h2 className="font-semibold mb-2">Recent runs</h2>
                <ul className="divide-y divide-[#d4c9b0]">
                  {data.runs.length === 0 && <li className="text-[#7a7060]">None yet.</li>}
                  {data.runs.map((r) => (
                    <li key={r.id} className="py-2">
                      <span className="capitalize">{r.agent}</span> {r.job} · {day(r.started_at)} · {r.status}
                      {r.stats && ` · ${Object.entries(r.stats).filter(([, v]) => v).map(([k, v]) => `${v} ${k.replace("_", " ")}`).join(", ")}`}
                      {r.note && <p className="text-[#7a7060]">{r.note}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}
