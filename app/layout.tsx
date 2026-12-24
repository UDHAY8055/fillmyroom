import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import { Suspense } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BottomNav from "@/components/BottomNav";
import StayAssistant from "@/components/StayAssistant";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "FillMyRoom · Tonight's empty rooms at up to half price",
    template: "%s · FillMyRoom",
  },
  description:
    "Arriving late? Book rooms, homestays, farmhouses and villas that are still empty tonight, at up to half price. Manali, Kasol, Shimla, Rishikesh and 400+ places across every district of North India. Pay at the property.",
  keywords: [
    "last minute hotel",
    "tonight hotel deals",
    "late night check in",
    "cheap homestay tonight",
    "Manali homestay",
    "Kasol stay",
    "Shimla hotel tonight",
    "Rishikesh room",
    "half price room",
  ],
  applicationName: "FillMyRoom",
  openGraph: {
    type: "website",
    siteName: "FillMyRoom",
    locale: "en_IN",
    url: SITE_URL,
    title: "FillMyRoom · Tonight's empty rooms at up to half price",
    description:
      "Arriving late? Book a room that's still empty tonight, at up to half price. Pay at the property.",
  },
  appleWebApp: { capable: true, title: "FillMyRoom", statusBarStyle: "default" },
  twitter: {
    card: "summary_large_image",
    title: "FillMyRoom · Tonight's empty rooms at up to half price",
    description: "Arriving late? Book a room that's still empty tonight, at up to half price.",
  },
};

export const viewport: Viewport = {
  themeColor: "#A65A35",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={dmSans.variable}>
      <body className="font-sans antialiased bg-white text-ink min-h-screen flex flex-col">
        <Suspense fallback={<div className="h-[72px] sm:h-[88px] border-b border-line" />}>
          <Header />
        </Suspense>
        <div className="flex-1 flex flex-col">{children}</div>
        <Footer />
        <Suspense fallback={null}>
          <BottomNav />
        </Suspense>
        <Suspense fallback={null}>
          <StayAssistant />
        </Suspense>
      </body>
    </html>
  );
}
