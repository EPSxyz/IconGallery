import CharityList from "@/components/CharityList";
import { PageIntro } from "@/components/PageParts";
import ShareButton from "@/components/ShareButton";
import { churchStatus } from "@/lib/churches";
import { getIcons } from "@/lib/directory";
import { countPeople } from "@/lib/format";
import { buildCharities } from "@/lib/icons";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Charities Athletes Support",
  description: "Every charity on Fan Funds, and the athletes, coaches and sports broadcasters who support each one.",
  path: "/charities",
});

export const revalidate = 300;

export default async function CharitiesPage() {
  const charities = buildCharities(await getIcons())
    .sort((a, b) => b.supporters.length - a.supporters.length) // most supporters first; ties stay alphabetical
    .map(({ charity, supporters }) => ({
    id: charity.id,
    slug: charity.slug,
    name: charity.name,
    mission: charity.mission_statement,
    church: churchStatus(charity)?.label ?? null,
    count: countPeople(supporters.map((s) => s.icon)),
    supporters: supporters.map((s) => s.icon.name),
  }));
  return (
    <>
      <PageIntro title="The Charities">
        <p>Every charity in the directory, and who champions each one.</p>
        <div className="mt-6"><ShareButton title="Charities on Fan Funds" /></div>
      </PageIntro>
      <CharityList charities={charities} />
    </>
  );
}
