import { NextResponse } from "next/server";
import { sendNotification, type PushSubscription, type WebPushError } from "web-push";
import { SITE_URL } from "@/lib/site";

// The database calls this when a message arrives (db/migrations/010). It brings the signing key and the reviewer's
// devices with it, so nothing is kept here, and a caller without that key can't reach those devices.

// Only real push services, so this can't be used to send requests anywhere else
const PUSH_HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+(push\.apple\.com|notify\.windows\.com))$/;

function isPushAddress(endpoint: unknown) {
  if (typeof endpoint !== "string" || !URL.canParse(endpoint)) return false;
  const u = new URL(endpoint);
  return u.protocol === "https:" && !u.port && PUSH_HOSTS.test(u.hostname);
}

export async function POST(request: Request) {
  const b = await request.json().catch(() => null);
  const text = (v: unknown, max: number) => typeof v === "string" && v.length > 0 && v.length <= max;
  if (!b || !text(b.publicKey, 100) || !text(b.privateKey, 60) || !text(b.title, 100) || !text(b.body, 200) ||
      !Array.isArray(b.devices) || b.devices.length > 5 || !b.devices.every((d: PushSubscription | null) => isPushAddress(d?.endpoint))) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const payload = JSON.stringify({ title: b.title, body: b.body, waiting: Number(b.waiting) || 0 });
  const results = await Promise.allSettled(
    b.devices.map((d: PushSubscription) =>
      sendNotification(d, payload, {
        vapidDetails: { subject: SITE_URL, publicKey: b.publicKey, privateKey: b.privateKey },
        TTL: 24 * 60 * 60,
        urgency: "high",
        timeout: 8_000,
      })),
  );
  const problems = results.flatMap((r) => (r.status === "rejected" ? [(r.reason as WebPushError).statusCode ?? "no answer"] : []));
  if (problems.length) console.error("[/api/alerts] Not delivered:", problems.join(", "));
  return NextResponse.json({ sent: results.length - problems.length, problems });
}
