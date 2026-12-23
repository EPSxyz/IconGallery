import Link from "next/link";
import SiteLayout from "./(site)/layout";
import FramedPage from "@/components/FramedPage";

export default function NotFound() {
  return (
    <SiteLayout>
      <FramedPage eyebrow="Page Not Found" title="We couldn't find that page.">
        <p className="text-sm text-[#6b6252] font-sans mb-6 leading-relaxed">
          The link may be out of date, or the page may have moved. The directory is a good place to pick things up again.
        </p>
        <Link href="/" className="inline-block border border-[#2c2c2c] text-[#2c2c2c] hover:bg-[#2c2c2c] hover:text-[#fdfbf7] text-[11px] tracking-widest uppercase font-sans px-6 py-3 rounded-sm transition-colors">
          Browse the Directory
        </Link>
      </FramedPage>
    </SiteLayout>
  );
}
