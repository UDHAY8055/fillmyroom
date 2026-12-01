"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

const TOWNS = [
  { name: "Manali", tag: "Snow, cafes & old town", emoji: "🏔️", from: "#C98B6B", to: "#7A3E22" },
  { name: "Kasol", tag: "Riverside stays", emoji: "🌲", from: "#8FA77F", to: "#4E6B43" },
  { name: "Shimla", tag: "Classic hill station", emoji: "🏘️", from: "#D6A77A", to: "#9A6235" },
  { name: "Dharamshala", tag: "Mountains & monasteries", emoji: "🛕", from: "#B79C85", to: "#6E5543" },
  { name: "Mussoorie", tag: "Queen of the hills", emoji: "🌄", from: "#A7B3C2", to: "#5B6878" },
  { name: "Rishikesh", tag: "Ganga & yoga", emoji: "🌊", from: "#E0B48A", to: "#A65A35" },
];

const STEPS = [
  { icon: "🏠", title: "Owner posts tonight's room", text: "Rooms still empty in the evening go live at up to half price." },
  { icon: "📱", title: "You request it", text: "Pick a room, add your name, phone and arrival time. No payment online." },
  { icon: "🔑", title: "Arrive & pay at the property", text: "The owner confirms and calls you. Pay when you check in." },
];

export default function Home() {
  const router = useRouter();
  const [town, setTown] = useState("Manali");

  return (
    <main className="w-full">
      {/* Hero + search */}
      <section className="px-5 pt-14 pb-10 text-center">
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">
          Arriving late tonight?
        </h1>
        <p className="mt-3 text-lg text-muted">
          Book a room that's still empty, at up to <span className="text-clay font-semibold">half price</span>.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            router.push(`/tonight/${town.toLowerCase()}`);
          }}
          className="mt-8 mx-auto max-w-2xl flex items-center bg-white border border-line rounded-full shadow-[0_6px_20px_rgba(0,0,0,0.08)] p-2 pl-7"
        >
          <label className="flex-1 text-left cursor-pointer">
            <span className="block text-xs font-semibold">Where</span>
            <select
              value={town}
              onChange={(e) => setTown(e.target.value)}
              className="w-full bg-transparent text-sm text-muted outline-none cursor-pointer -ml-1"
            >
              {TOWNS.map((t) => (
                <option key={t.name}>{t.name}</option>
              ))}
            </select>
          </label>
          <div className="hidden sm:block border-l border-line px-7 text-left">
            <span className="block text-xs font-semibold">When</span>
            <span className="block text-sm text-muted">Tonight</span>
          </div>
          <button
            type="submit"
            className="bg-clay hover:bg-clay-dark text-white rounded-full h-12 px-5 flex items-center gap-2 font-semibold transition"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <span className="hidden sm:inline">Search</span>
          </button>
        </form>
      </section>

      {/* Destinations */}
      <section className="max-w-6xl mx-auto px-5 pb-14">
        <h2 className="text-2xl font-semibold tracking-tight">Where are you staying tonight?</h2>
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-7">
          {TOWNS.map((t) => (
            <Link key={t.name} href={`/tonight/${t.name.toLowerCase()}`} className="group">
              <div
                className="aspect-[4/3] rounded-2xl grid place-items-center text-5xl transition group-hover:scale-[1.02]"
                style={{ backgroundImage: `linear-gradient(135deg, ${t.from}, ${t.to})` }}
              >
                {t.emoji}
              </div>
              <div className="mt-3 flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold">{t.name}</h3>
                  <p className="text-sm text-muted">{t.tag}</p>
                </div>
                <span className="text-xs font-semibold text-clay bg-clay-light rounded-full px-2 py-1 whitespace-nowrap">
                  Tonight
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-line">
        <div className="max-w-6xl mx-auto px-5 py-14">
          <h2 className="text-2xl font-semibold tracking-tight">How it works</h2>
          <div className="mt-6 grid sm:grid-cols-3 gap-5">
            {STEPS.map((s) => (
              <div key={s.title} className="rounded-2xl border border-line p-6">
                <div className="text-3xl">{s.icon}</div>
                <h3 className="mt-3 font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-muted">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Owner CTA */}
      <section className="max-w-6xl mx-auto px-5 pb-16">
        <div className="rounded-3xl bg-clay-light p-8 sm:p-12 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Room still empty tonight?</h2>
            <p className="mt-2 text-muted">Something is better than nothing. Fill it at half price in 2 minutes.</p>
          </div>
          <Link
            href="/owner/login"
            className="bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-6 py-3 text-center transition"
          >
            Post your room
          </Link>
        </div>
      </section>

      <footer className="border-t border-line py-6 text-center text-sm text-muted">
        © 2026 fillmyroom · Made in India
      </footer>
    </main>
  );
}