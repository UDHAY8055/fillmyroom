import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" });

export const metadata: Metadata = {
  title: "FillMyRoom",
  description: "Fill your empty room tonight at half price",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={dmSans.variable}>
      <body className="font-sans antialiased bg-white text-ink">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-line">
          <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-clay text-white grid place-items-center text-base">
                🌙
              </span>
              <span className="text-xl font-bold tracking-tight text-clay">
                fillmyroom
              </span>
            </Link>
            <Link
              href="/owner"
              className="text-sm font-semibold rounded-full px-4 py-2 hover:bg-gray-100"
            >
              Post your room
            </Link>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}