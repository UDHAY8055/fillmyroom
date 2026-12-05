import Link from "next/link";

const COLUMNS = [
  {
    title: "Support",
    links: [
      { href: "/help", label: "Help centre" },
      { href: "/destinations", label: "All destinations" },
      { href: "/help#travellers", label: "Booking a room" },
      { href: "/help#safety", label: "Safety" },
    ],
  },
  {
    title: "Hosting",
    links: [
      { href: "/host", label: "Post your empty room" },
      { href: "/owner", label: "Host dashboard" },
      { href: "/help#hosts", label: "Hosting help" },
    ],
  },
  {
    title: "FillMyRoom",
    links: [
      { href: "/about", label: "About us" },
      { href: "/terms", label: "Terms" },
      { href: "/privacy", label: "Privacy" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="bg-[#FAFAF8] border-t border-line mt-16">
      <div className="max-w-7xl mx-auto px-5 py-12 grid gap-8 sm:grid-cols-3">
        {COLUMNS.map((c) => (
          <div key={c.title}>
            <h3 className="text-sm font-semibold">{c.title}</h3>
            <ul className="mt-3 space-y-2.5">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-muted hover:text-ink hover:underline">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="max-w-7xl mx-auto px-5 py-6 pb-24 sm:pb-6 flex flex-col sm:flex-row gap-3 justify-between text-sm">
          <p>
            © 2026 FillMyRoom ·{" "}
            <Link href="/privacy" className="hover:underline">Privacy</Link> ·{" "}
            <Link href="/terms" className="hover:underline">Terms</Link> ·{" "}
            <Link href="/about" className="hover:underline">About</Link>
          </p>
          <p className="flex items-center gap-5 font-semibold">
            <span>🌐 English (IN)</span>
            <span>₹ INR</span>
            <span className="font-normal text-muted">Made in India 🇮🇳</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
