import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { DONATIONS_TRIAL } from "@/lib/donations";
import { checkMessage, isMessageKind } from "@/lib/messages";

// Proves to the database that a message came through the site (db/migrations/008_forms_and_backups.sql).
// The visitor's address is sent only as a code that changes daily, so the database can limit how much one person sends.
function formHeaders(request: Request): Record<string, string> {
  const key = process.env.FORM_KEY?.trim();
  if (!key) return {};
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim();
  if (!ip) return { "x-form-key": key };
  const day = new Date().toISOString().slice(0, 10);
  return { "x-form-key": key, "x-form-sender": createHmac("sha256", key).update(`${day} ${ip}`).digest("hex").slice(0, 32) };
}

// Saves a contact, claim or donation form to the database, where only the reviewer can read it.
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  if (!isMessageKind(body.kind)) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  if (body.company) return NextResponse.json({ ok: true }); // honeypot: let the bot think it worked

  const { fields, errors } = checkMessage(body.kind, body);
  if (Object.keys(errors).length) return NextResponse.json({ errors }, { status: 422 });
  if (body.kind === "donation" && DONATIONS_TRIAL) return NextResponse.json({ ok: true });

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.error("[/api/messages] Supabase env not configured");
    return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  }

  try {
    const res = await fetch(`${url}/rest/v1/rpc/ff_message_send`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...formHeaders(request) },
      body: JSON.stringify({ p_kind: body.kind, p_fields: fields }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return NextResponse.json({ ok: true });
    if (res.status === 429) return NextResponse.json({ error: "Too many messages" }, { status: 429 });
    console.error("[/api/messages] Supabase error:", res.status, await res.text());
  } catch (err) {
    console.error("[/api/messages] Request failed:", err);
  }
  return NextResponse.json({ error: "Unavailable" }, { status: 502 });
}
