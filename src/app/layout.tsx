import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic, Chakra_Petch } from "next/font/google";
import "./globals.css";
import { Footer, SystemBar } from "@/components/hud";
import { SITE_URL } from "@/lib/api";

const arabic = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-arabic", display: "swap" });
const hud = Chakra_Petch({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-hud", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Almadinah Academy | المدينة المنورة • حي الروابي",
  description: "مركز قيادة الاستدعاءات والجاهزية لأكاديمية المدينة المنورة في حي الروابي.",
};
export const viewport: Viewport = { themeColor: "#050912", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${arabic.variable} ${hud.variable}`}>
      <body>
        <SystemBar />
        <main className="mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
        <Footer />
      </body>
    </html>
  );
}