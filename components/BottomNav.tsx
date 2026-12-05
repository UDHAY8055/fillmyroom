"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Explore", icon: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" },
  {
    href: "/saved",
    label: "Saved",
    icon: "M12 20s-7-4.3-9-8.6C1.6 8.3 3.6 5 7 5c2 0 3.4 1 5 2.8C13.6 6 15 5 17 5c3.4 0 5.4 3.3 4 6.4-2 4.3-9 8.6-9 8.6z",
  },
  { href: "/trips", label: "Trips", icon: "M4 7h16v12H4zM9 7V5h6v2" },
  { href: "/owner", label: "Host", icon: "M3 11l9-7 9 7v9H3zM9 20v-6h6v6" },
];

// Airbnb-style tab bar on phones
export default function BottomNav() {
  const path = usePathname();
  // Listing pages have their own bottom "Request to book" bar
  if (path?.startsWith("/book/")) return null;
  return (
    <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line">
      <div className="grid grid-cols-4">
        {ITEMS.map((it) => {
          const active = it.href === "/" ? path === "/" : path?.startsWith(it.href);
          return (
            <Link
              key={it.href}
              href={it.href}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${
                active ? "text-clay" : "text-muted"
              }`}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={it.icon} />
              </svg>
              {it.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
