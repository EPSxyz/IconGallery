"use client";

import { useEffect, useState } from "react";
import { canAlert, currentDevice, isApp, isIphone, registerWorker, saveDevice, turnOffAlerts, turnOnAlerts } from "@/lib/phoneApp";

type Call = (fn: string, args?: Record<string, unknown>) => Promise<unknown>;
type Result = { status: number | null; error: string | null; answer: string | null } | null;

const btn = "text-sm px-4 py-2 rounded-sm border transition-colors disabled:opacity-50";
const solid = `${btn} bg-[#2c2c2c] border-[#2c2c2c] text-[#fdfbf7] hover:bg-[#4a7c59] hover:border-[#4a7c59]`;
const line = `${btn} border-[#d4c9b0] text-[#2c2c2c] hover:border-[#2c2c2c]`;
const box = "bg-[#faf6ec] border border-[#d4c9b0] rounded-sm p-4 text-sm space-y-3";

const explain = (e: unknown) => {
  const m = (e as Error).message;
  return /could not find the function/i.test(m) ? "Alerts aren't set up in the database yet. Run script 010 first." : m;
};
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

// Alerts for new messages, for this device only.
export default function PhoneAlerts({ call, onMoveToApp }: { call: Call; onMoveToApp: () => void }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!canAlert()) return;
    currentDevice().then(async (sub) => {
      const active = !!sub && Notification.permission === "granted";
      setOn(active);
      // phones replace a device's address now and then, so save it again each time the page opens
      if (active) { await registerWorker(); await saveDevice(call, sub); }
    }).catch((e) => setNote(explain(e)));
  }, [call]);

  const act = async (job: () => Promise<string>) => {
    setBusy(true);
    setNote("");
    try { setNote(await job()); } catch (e) { setNote(explain(e)); }
    setBusy(false);
  };

  const test = async () => {
    if (!(await call("ff_alert_test"))) return "No device is set up for alerts.";
    for (let i = 0; i < 8; i++) {
      await wait(2000);
      const r = (await call("ff_alert_result")) as Result;
      if (!r) continue;
      if (r.status === 200 && /"problems":\[\]/.test(r.answer ?? "")) return "Test sent. It should appear in a few seconds.";
      return `The test didn't reach every device (${r.error ?? r.answer ?? r.status}).`;
    }
    return "The test is taking longer than usual. If nothing appears in a minute, tell Claude.";
  };

  // iPhones allow alerts only for pages added to the Home Screen
  if (isIphone() && !isApp()) {
    return (
      <div className={box}>
        <p><strong>Get alerts on this phone.</strong> Use this page as an app, and it can tell you when a message arrives.</p>
        <button className={solid} onClick={onMoveToApp}>Set up the app</button>
      </div>
    );
  }
  if (!canAlert()) return null;

  return (
    <div className={box}>
      {on ? (
        <>
          <p><strong>Alerts are on for this device.</strong></p>
          <div className="flex flex-wrap gap-2">
            <button className={line} disabled={busy} onClick={() => act(test)}>Send a test</button>
            <button className={line} disabled={busy} onClick={() => act(async () => { await turnOffAlerts(call); setOn(false); return ""; })}>Turn off</button>
          </div>
        </>
      ) : (
        <>
          <p><strong>Alerts are off for this device.</strong> Turn them on to hear about new messages.</p>
          <button className={solid} disabled={busy} onClick={() => act(async () => { await turnOnAlerts(call); setOn(true); return "Alerts are on."; })}>Turn on alerts</button>
        </>
      )}
      <p role="status" className={note ? "" : "sr-only"}>{note}</p>
    </div>
  );
}
