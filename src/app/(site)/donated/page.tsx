import { Suspense } from "react";
import DonatedPage from "@/components/DonatedPage";
import FramedPage from "@/components/FramedPage";
import { getIcons } from "@/lib/directory";
import { donationForm } from "@/lib/donations";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "I donated",
  description: "Gave to a charity an athlete supports? Tell Fan Funds, and leave a few words for them.",
  path: "/donated",
});

export const revalidate = 300;

export default async function Donated() {
  const [icons, form] = await Promise.all([getIcons(), donationForm()]);
  const people = icons.map((i) => ({ slug: i.slug, name: i.name, charities: i.charities.map((c) => c.name) }));
  return (
    <FramedPage eyebrow="I Donated" title="Tell us about your donation">
      <p className="text-base text-[#4a3e2e] font-sans mb-6 leading-relaxed">
        Did you give to a cause an athlete, coach or broadcaster cares about? Tell us about it, and leave them a few words if you like.
      </p>
      {form === "closed" ? (
        <p className="font-sans text-base text-[#2c2c2c]">This form isn&apos;t available right now. Please try again in a little while.</p>
      ) : (
        // the address says who the gift was for, which only the browser knows on a page built ahead of time
        <Suspense fallback={null}>
          <DonatedPage people={people} trial={form === "trial"} />
        </Suspense>
      )}
    </FramedPage>
  );
}
