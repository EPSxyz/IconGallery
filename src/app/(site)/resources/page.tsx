import GuideLibrary from "@/components/GuideLibrary";
import { PageIntro } from "@/components/PageParts";
import { summarize } from "@/lib/guideText";
import { pageMetadata } from "@/lib/site";
import { FEATURED, GUIDES } from "@/resources";

export const metadata = pageMetadata({
  title: "Resources: Guides to Athletes' Charities and Giving",
  description: "Plain-language guides to how athletes' charities work and what to know before you give.",
  path: "/resources",
});

export default function ResourcesPage() {
  return (
    <>
      <PageIntro title="Resources">
        <p>Plain-language guides to how athletes&apos; charities work and what to know before you give.</p>
      </PageIntro>
      <GuideLibrary guides={GUIDES.map(summarize)} featured={FEATURED.map((g) => g.slug)} />
    </>
  );
}
