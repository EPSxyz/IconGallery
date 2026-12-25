import Navbar from "@/components/Navbar";
import { Footer } from "@/components/SiteChrome";
import { sportsDay } from "@/lib/day";
import { logoChanges } from "@/lib/logo";

// Header and footer for every public page. /review sits outside this group on purpose.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col min-h-screen bg-[#fdfbf7]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-[#2c2c2c] focus:text-[#fdfbf7] focus:px-4 focus:py-2 text-sm font-sans"
      >
        Skip to content
      </a>
      <Navbar logo={logoChanges(sportsDay())} />
      <main id="main" className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
