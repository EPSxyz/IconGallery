// Whether the "I donated" form can be used here. Server only.

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

// Previews and local copies show the form so it can be tried, but save nothing.
export const DONATIONS_TRIAL = process.env.VERCEL_ENV === "preview" || !SUPABASE_URL || !SUPABASE_ANON_KEY;

// "closed" until the database can save a note (db/migrations/007_seasons_and_donations.sql).
export async function donationForm(): Promise<"open" | "trial" | "closed"> {
  if (DONATIONS_TRIAL) return "trial";
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/ff_donations_ready`, {
      headers: { apikey: SUPABASE_ANON_KEY!, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok && (await res.json()) === true ? "open" : "closed";
  } catch {
    return "closed";
  }
}
