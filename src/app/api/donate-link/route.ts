import { DONATIONS_TRIAL } from "@/lib/donations";

const BOTS = /bot|crawl|spider|slurp|headless|preview/i;
const isId = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;

// Adds one to a Donate button's count for today. Nothing about the visitor is passed on or saved.
// The visitor is already on their way to the charity, so the answer is the same whatever happens.
export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  const site = request.headers.get("sec-fetch-site");
  if (DONATIONS_TRIAL || (site && site !== "same-origin") || BOTS.test(request.headers.get("user-agent") ?? "bot")) return done;

  const body = (await request.json().catch(() => null)) as { charity?: unknown; icon?: unknown } | null;
  if (!isId(body?.charity) || (body.icon !== undefined && !isId(body.icon))) return done;

  const key = process.env.SUPABASE_ANON_KEY!;
  const formKey = process.env.FORM_KEY?.trim();
  try {
    const res = await fetch(`${process.env.SUPABASE_URL}/rest/v1/rpc/ff_donate_click`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(formKey ? { "x-form-key": formKey } : {}), // proves the click came through the site
      },
      body: JSON.stringify({ p_charity: body.charity, p_icon: body.icon ?? null }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("[/api/donate-link] Supabase error:", res.status, await res.text());
  } catch (err) {
    console.error("[/api/donate-link] Request failed:", err);
  }
  return done;
}
