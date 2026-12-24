import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Help centre",
  description: "How FillMyRoom works for travellers and property owners: booking tonight, check-in, payment, cancellations and safety.",
};

const SECTIONS = [
  {
    id: "travellers",
    title: "Booking a room",
    items: [
      {
        q: "How does FillMyRoom work?",
        a: "Owners post rooms that are still empty tonight at up to half price. You pick one, pay online with your name, phone and arrival time, and the owner confirms. If they can't take you, you get a full refund.",
      },
      {
        q: "I'm arriving after midnight. Which night do I book?",
        a: "Just book what you see. From 12 AM to 6 AM, the site still shows the previous night's rooms, because that's the night you're staying. Check-out is 11 AM the next morning.",
      },
      {
        q: "How do I know my booking is confirmed?",
        a: "After you send a request, tap \"Track your booking\". The page turns green when the owner accepts, and shows their phone number and directions. You'll also find it under Trips.",
      },
      {
        q: "Can I book for future dates?",
        a: "Yes. In the search, tap When → Dates and pick check-in and checkout. Planned stays are at the owner's usual price; half price is only for tonight's empty rooms. You pay online when you send the request, and get a full refund if the owner declines.",
      },
      {
        q: "How do I pay?",
        a: "Online, when you book, with UPI, card or netbanking. You pay the room price plus a ₹49 booking fee. Nothing more to pay at the property.",
      },
      {
        q: "My plans changed. How do I cancel?",
        a: "Tap \"Cancel booking\" on your booking page. Before the owner confirms, you get everything back. After they confirm, you get the room price back and the ₹49 booking fee is kept. Please also call the owner so they can give the room to someone else.",
      },
      {
        q: "When do I get my refund?",
        a: "Refunds start automatically and go back to the way you paid. Banks usually take 5–7 working days to show the money. Your booking page shows the refund status.",
      },
    ],
  },
  {
    id: "hosts",
    title: "Hosting",
    items: [
      {
        q: "How do I list my place?",
        a: "Sign up, add your place (name, town, usual price, photos). Once approved, you can post an empty room on any night in about 2 minutes.",
      },
      {
        q: "When does tonight's offer disappear?",
        a: "At 6 AM, or as soon as all your rooms are filled. You can also remove it any time from your dashboard.",
      },
      {
        q: "Who can see my phone number?",
        a: "Only guests whose booking you have accepted. It's never shown on public listing pages.",
      },
    ],
  },
  {
    id: "safety",
    title: "Safety",
    items: [
      {
        q: "Are owners checked?",
        a: "Every new place is reviewed before it can post rooms. If anything doesn't match the listing, tell us and we'll look into it.",
      },
      {
        q: "Who can write reviews?",
        a: "Only guests with a confirmed booking. Tonight guests can review from their booking page, and planned-stay guests once their stay has started. Each booking gets one review, so ratings come from real stays.",
      },
      {
        q: "Tips for arriving late",
        a: "Share your booking page with a friend or family member, keep your phone charged, and call the owner when you're about 30 minutes away.",
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <main className="max-w-3xl mx-auto px-5 py-10 w-full">
      <h1 className="text-4xl font-bold tracking-tight">Help centre</h1>
      <p className="mt-2 text-muted">Everything about booking tonight&apos;s rooms and hosting on FillMyRoom.</p>

      <div className="mt-6 flex flex-wrap gap-2">
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="rounded-full border border-gray-300 px-4 py-2 text-sm font-semibold hover:border-ink">
            {s.title}
          </a>
        ))}
      </div>

      {SECTIONS.map((s) => (
        <section key={s.id} id={s.id} className="mt-12 scroll-mt-24">
          <h2 className="text-2xl font-semibold">{s.title}</h2>
          <div className="mt-4 divide-y divide-line border-y border-line">
            {s.items.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {f.q}
                  <span className="text-xl text-muted transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      ))}

      <div className="mt-14 rounded-3xl bg-clay-light p-8 text-center">
        <h2 className="text-xl font-semibold">Still need help?</h2>
        <p className="mt-1 text-muted">Check your booking page first, it has the owner&apos;s number once confirmed.</p>
        <Link href="/trips" className="inline-block mt-4 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition">
          Go to my trips
        </Link>
      </div>
    </main>
  );
}
