// Reads the directory. Server only: importing this in a client component would ship the snapshot to visitors.

import { cache } from "react";
import snapshot from "@/data/icons-snapshot.json";
import { buildIcons, type Icon, type RawIconRow } from "@/lib/icons";
import type { SeasonData } from "@/lib/seasons";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

// Nested read: each icon with its live charity ties, any fiscal sponsor, and awards.
const FIGURES = "name,entity_type,annual_revenue,total_expenses,net_assets,grant_expense_ratio,financials_year,propublica_url";
const SELECT =
  "id,name,category,subcategory,claimed,image_url," +
  "icon_charities(relationship_type,significance,sources," +
  `charities(id,ein,mission_statement,description,donation_url,image_url,${FIGURES},` +
  `fiscal_sponsor:fiscal_sponsor_id(${FIGURES}))),` +
  "icon_recognitions(id,year,level,sources,recognitions(name),charities(name))";

async function fetchRows(): Promise<RawIconRow[]> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new Error("Supabase env not configured");
  const res = await fetch(`${SUPABASE_URL}/rest/v1/icons?select=${encodeURIComponent(SELECT)}&order=name`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    next: { revalidate: 300 },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Supabase answered ${res.status}: ${await res.text()}`);
  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length === 0) throw new Error("Supabase returned no icons");
  return rows;
}

// Once the site is running, a failed refresh is left to throw, so Next keeps serving the last
// good page. Only a build, or a copy with no database settings, uses the bundled snapshot.
export const getIcons = cache(async (): Promise<Icon[]> => {
  try {
    return buildIcons(await fetchRows());
  } catch (err) {
    const building = process.env.NEXT_PHASE === "phase-production-build";
    if (SUPABASE_URL && SUPABASE_ANON_KEY && !building) throw err;
    console.warn("[icons] Using the bundled snapshot:", err);
    return buildIcons(snapshot as unknown as RawIconRow[]);
  }
});

async function readTable<T>(query: string): Promise<T[]> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${query}`, {
    headers: { apikey: SUPABASE_ANON_KEY!, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    next: { revalidate: 300 },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Supabase answered ${res.status}`);
  return res.json();
}

// Lineups and date changes set by the daily run. The featured section works without them, so a
// failure here never takes the page down.
export const getSeasonData = cache(async (): Promise<SeasonData> => {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return { picks: [], changes: [] };
  try {
    const [picks, changes] = await Promise.all([
      readTable<SeasonData["picks"][number]>("season_picks?select=season,icon_id,grp,pos"),
      readTable<SeasonData["changes"][number]>("season_changes?select=season,cancelled,shown,lead"),
    ]);
    return { picks, changes };
  } catch (err) {
    console.warn("[seasons] Using the starter lineups:", err);
    return { picks: [], changes: [] };
  }
});
