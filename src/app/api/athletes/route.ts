import { NextResponse } from "next/server";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

// Nested read: each icon with its live charity ties, any fiscal sponsor, and awards.
const FIGURES = "name,entity_type,annual_revenue,total_expenses,net_assets,grant_expense_ratio,financials_year,propublica_url";
const SELECT =
  "id,name,category,subcategory,claimed,image_url," +
  "icon_charities(relationship_type,significance,sources," +
  `charities(id,mission_statement,description,donation_url,image_url,${FIGURES},` +
  `fiscal_sponsor:fiscal_sponsor_id(${FIGURES}))),` +
  "icon_recognitions(id,year,level,sources,recognitions(name),charities(name))";

export async function GET() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return new NextResponse("Supabase env not configured", { status: 500 });
  }

  try {
    const url = `${SUPABASE_URL}/rest/v1/icons?select=${encodeURIComponent(SELECT)}&order=name`;
    const res = await fetch(url, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      next: { revalidate: 300 },
    });

    if (!res.ok) {
      console.error("[/api/athletes] Supabase error:", res.status, await res.text());
      return new NextResponse("Upstream data unavailable", { status: 502 });
    }

    const data = await res.json();
    return new NextResponse(JSON.stringify(data), {
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "s-maxage=300, stale-while-revalidate=60",
      },
    });
  } catch (err) {
    console.error("[/api/athletes] Fetch error:", err);
    return new NextResponse("Failed to fetch data", { status: 500 });
  }
}
