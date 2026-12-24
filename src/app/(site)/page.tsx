import type { Metadata } from "next";
import FanFunds from "@/components/FanFunds";
import { getIcons } from "@/lib/directory";
import { toCard } from "@/lib/icons";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Rebuilt from the database at most every five minutes
export const revalidate = 300;

export default async function Home() {
  return <FanFunds icons={(await getIcons()).map(toCard)} />;
}
