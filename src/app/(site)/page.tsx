import type { Metadata } from "next";
import FanFunds from "@/components/FanFunds";
import StructuredData from "@/components/StructuredData";
import SeasonFeature from "@/components/SeasonFeature";
import { sportsDay } from "@/lib/day";
import { getIcons, getSeasonData } from "@/lib/directory";
import { toCard } from "@/lib/icons";
import { featuredOn } from "@/lib/seasons";
import { siteData } from "@/lib/structuredData";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Rebuilt from the database at most every five minutes, which also moves the featured season along
export const revalidate = 300;

export default async function Home() {
  const [icons, seasonData] = await Promise.all([getIcons(), getSeasonData()]);
  const cards = icons.map(toCard);
  return (
    <>
      <StructuredData data={siteData} />
      <FanFunds
        icons={cards}
        featured={<SeasonFeature seasons={featuredOn(sportsDay(), icons, seasonData)} icons={cards} />}
      />
    </>
  );
}
