import type { Metadata } from "next";
import { connection } from "next/server";
import ReviewLog from "@/components/ReviewLog";

export const metadata: Metadata = {
  title: "Review log — Fan Funds",
  robots: { index: false, follow: false },
  manifest: "/review/manifest.webmanifest",
  appleWebApp: { capable: true, title: "FF Review" },
};

export default async function ReviewPage() {
  // read the settings at request time; both values are public by design
  await connection();
  return <ReviewLog url={process.env.SUPABASE_URL ?? ""} anonKey={process.env.SUPABASE_ANON_KEY ?? ""} />;
}
