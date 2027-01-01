import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import FramedPage from "@/components/FramedPage";
import { Breadcrumb } from "@/components/PageParts";
import ShareButton from "@/components/ShareButton";
import StructuredData from "@/components/StructuredData";
import { guideMonth, guidePath } from "@/lib/resources";
import { pageMetadata } from "@/lib/site";
import { guideData } from "@/lib/structuredData";
import { FEATURED, GUIDES } from "@/resources";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false; // every guide is known when the site is built
export const generateStaticParams = () => GUIDES.map(({ slug }) => ({ slug }));

const findGuide = async ({ params }: Props) => {
  const { slug } = await params;
  return GUIDES.find((g) => g.slug === slug);
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const guide = await findGuide(props);
  return guide ? pageMetadata({ title: guide.title, description: guide.description, path: guidePath(guide) }) : {};
}

export default async function GuidePage(props: Props) {
  const guide = await findGuide(props);
  if (!guide) notFound();
  const { Body } = guide;
  // The same topic first, then the guides everyone should read
  const next = [...new Set([...GUIDES.filter((g) => g.topic === guide.topic), ...FEATURED])].filter((g) => g !== guide).slice(0, 3);

  return (
    <>
      <StructuredData data={guideData(guide)} />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 -mb-8 sm:-mb-16">
        <Breadcrumb href="/resources" label="Resources" current={guide.topic} />
      </div>
      <FramedPage eyebrow={`Updated ${guideMonth(guide.updated)}`} title={guide.title} wide>
        <article
          className="font-sans text-base leading-relaxed text-[#2c2c2c] space-y-10
            [&_a]:underline [&_a]:underline-offset-2 [&_a]:text-[#3f6b4c] [&_a:hover]:text-[#2c2c2c]
            [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-2"
        >
          <Body />
          <div className="border-t border-[#d4c9b0] pt-8 space-y-6">
            <p className="text-sm text-[#6b6252]">
              This guide is a simplified overview of US federal tax rules as of {guideMonth(guide.updated)}. The rules have
              exceptions, and state law can add others. It is general information, not legal or tax advice.
            </p>
            <ShareButton title={`${guide.title} A Fan Funds guide`} />
          </div>
          {next.length > 0 && (
            <nav aria-label="More guides" className="border-t border-[#d4c9b0] pt-8">
              <h2 className="text-[11px] uppercase tracking-widest text-[#6b6252] mb-4">Keep Reading</h2>
              <ul>
                {next.map((g) => <li key={g.slug}><Link href={guidePath(g)}>{g.title}</Link></li>)}
              </ul>
            </nav>
          )}
        </article>
      </FramedPage>
    </>
  );
}
