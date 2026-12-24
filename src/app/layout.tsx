import type { Metadata } from "next";
import { Playfair_Display } from "next/font/google";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
});

const title = "Fan Funds: The Charities Your Favorite Athletes Champion";
const description =
  "Discover the charities that athletes, coaches and sports broadcasters care about, see how they are involved, and find out how to support them.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: title, template: `%s | ${SITE_NAME}` },
  description,
  openGraph: { siteName: SITE_NAME, type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${playfair.variable} h-full`}>
      <body className="min-h-full flex flex-col bg-[#fdfbf7] text-[#2c2c2c] antialiased">
        {children}
      </body>
    </html>
  );
}
