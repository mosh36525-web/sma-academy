import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic, Chakra_Petch } from "next/font/google";
import "./globals.css";
import { Footer, SystemBar } from "@/components/hud";
import { SITE_URL } from "@/lib/api";

const arabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic",
  display: "swap",
});

const hud = Chakra_Petch({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-hud",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Almadinah Academy | المدينة المنورة • حي الروابي",
  description: "منصة إدارة الاستدعاءات والجاهزية الرياضية لأكاديمية المدينة المنورة في حي الروابي.",
};

export const viewport: Viewport = {
  themeColor: "#070709",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${arabic.variable} ${hud.variable}`}>
      <body className="flex min-h-screen flex-col">
        <SystemBar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">{children}</main>
        <Footer />
      </body>
    </html>
  );
}