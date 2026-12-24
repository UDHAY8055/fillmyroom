import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Post your empty room tonight",
  description:
    "Own a room, homestay, farmhouse or villa in North India? When a room is still empty in the evening, post it on FillMyRoom in 2 minutes and fill it with late-arriving travellers.",
};

const STEPS = [
  {
    icon: "🏡",
    title: "Add your place once",
    text: "Name, town, usual price and up to 5 photos. We check it and approve it.",
  },
  {
    icon: "🌙",
    title: "Room still empty at night? Post it",
    text: "Pick a price (30%, 40% or 50% off, or type your own) and how late guests can check in. It goes live straight away. Or let Autopilot post it for you every evening (20–50% off).",
  },
  {
    icon: "📞",
    title: "Accept a paid request",
    text: "Every request is already paid online. You see the guest's name, phone and arrival time. Accept it and you get the full room price. Don't collect money at check-in.",
  },
];

const WHY = [
  { title: "Something is better than nothing", text: "An empty room earns ₹0. A half-price guest at 11 PM still pays you." },
  { title: "You stay in control", text: "You choose the price, the number of rooms, and how late you'll open the door." },
  { title: "Guests pay online, upfront", text: "Every request is already paid, so no no-shows. You keep 100% of your room price; guests pay a small booking fee." },
  { title: "Gone by morning", text: "Tonight's offer disappears automatically at 6 AM. Nothing to clean up." },
];

const FAQ = [
  {
    q: "What kind of places can I list?",
    a: "Rooms, homestays, farmhouses and villas anywhere in North India: Himachal, Uttarakhand, J&K, Ladakh, Punjab, Haryana, Chandigarh, Delhi, UP and Rajasthan.",
  },
  {
    q: "Do I have to post every night?",
    a: "No. Post only on nights when a room is still empty. Your place stays listed with its photos either way.",
  },
  {
    q: "What if two people request the same room?",
    a: "You accept the one you want. When all your rooms are filled, the offer is hidden from travellers automatically.",
  },
  {
    q: "How do guests find my address and number?",
    a: "Only after you accept. Guests see your phone number and directions on their booking page once confirmed.",
  },
];

export default function HostPage() {
  return (
    <main className="w-full">
      {/* Hero */}
      <section className="bg-clay-light">
        <div className="max-w-6xl mx-auto px-5 py-14 sm:py-20 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <p className="text-sm font-semibold text-clay uppercase tracking-wide">For property owners</p>
            <h1 className="mt-3 text-4xl sm:text-5xl font-bold tracking-tight">
              Room still empty tonight? Fill it.
            </h1>
            <p className="mt-4 text-lg text-muted">
              Post tonight&apos;s empty room at up to half price. Travellers arriving late book and pay online, and you keep
              100% of the room price.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/owner/login?mode=signup"
                className="bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-6 py-3.5 transition"
              >
                Get started, it&apos;s free
              </Link>
              <Link href="/owner/login" className="font-semibold rounded-xl px-6 py-3.5 border border-ink hover:bg-white transition">
                Log in
              </Link>
            </div>
          </div>
          <div className="rounded-3xl bg-white shadow-[0_8px_28px_rgba(0,0,0,0.10)] p-6">
            <p className="text-xs font-bold uppercase tracking-wide text-muted">Example · Manali homestay</p>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-muted">Usual price</span><span>₹2,000</span></div>
              <div className="flex justify-between"><span className="text-muted">Room empty at 9 PM?</span><span>Post at 50% off</span></div>
              <div className="flex justify-between"><span className="text-muted">Late guest books at 11 PM</span><span className="font-semibold">₹1,000</span></div>
              <div className="flex justify-between border-t border-line pt-3"><span className="font-semibold">Without FillMyRoom</span><span className="font-semibold">₹0</span></div>
              <div className="flex justify-between"><span className="font-semibold">With FillMyRoom</span><span className="font-bold text-clay text-lg">+₹1,000</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-6xl mx-auto px-5 py-14">
        <h2 className="text-3xl font-bold tracking-tight">How it works</h2>
        <div className="mt-8 grid sm:grid-cols-3 gap-5">
          {STEPS.map((s, i) => (
            <div key={s.title} className="rounded-3xl border border-line p-6">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{s.icon}</span>
                <span className="text-sm font-bold text-muted">Step {i + 1}</span>
              </div>
              <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm text-muted">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Why */}
      <section className="bg-[#FAFAF8] border-y border-line">
        <div className="max-w-6xl mx-auto px-5 py-14">
          <h2 className="text-3xl font-bold tracking-tight">Why owners use FillMyRoom</h2>
          <div className="mt-8 grid sm:grid-cols-2 gap-x-10 gap-y-8">
            {WHY.map((w) => (
              <div key={w.title}>
                <h3 className="text-lg font-semibold">{w.title}</h3>
                <p className="mt-1 text-muted">{w.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-5 py-14">
        <h2 className="text-3xl font-bold tracking-tight">Questions owners ask</h2>
        <div className="mt-6 divide-y divide-line border-y border-line">
          {FAQ.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
                {f.q}
                <span className="text-xl text-muted transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-muted">{f.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link
            href="/owner/login?mode=signup"
            className="inline-block bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-8 py-4 transition"
          >
            Post your first room
          </Link>
        </div>
      </section>
    </main>
  );
}
