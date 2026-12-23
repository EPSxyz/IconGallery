import type { Metadata } from "next";
import { Playfair_Display } from "next/font/google";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
});

export const metadata: Metadata = {
  title: "Fan Funds — The Charities Your Icons Champion",
  description: "Discover and support the charities and causes championed by the athletes, coaches and broadcasters you know.",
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
