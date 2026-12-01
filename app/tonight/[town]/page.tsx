"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

// Today's date in India time, like "2026-12-01"
function todayIST() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

const TYPE_LABEL: Record<string, string> = {
  room: "Room",
  homestay: "Homestay",
  farmhouse: "Whole farmhouse",
  villa: "Whole villa",
};

export default function TonightInTown() {
  const params = useParams<{ town: string }>();
  // "manali" -> "Manali"
  const town = params.town.charAt(0).toUpperCase() + params.town.slice(1);

  const [offers, setOffers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase
      .from("tonight_offers")
      .select(
        "id, price, rooms_left, latest_checkin, properties!inner(name, property_type, town, address, normal_price, max_guests)"
      )
      .eq("offer_date", todayIST())
      .eq("properties.town", town)
      .gt("rooms_left", 0)
      .order("price", { ascending: true })
      .then(({ data, error }) => {
        if (error) setError(error.message);
        setOffers(data ?? []);
        setLoading(false);
      });
  }, [town]);

  return (
    <main className="min-h-screen w-full max-w-3xl mx-auto p-6 flex flex-col gap-6">
      <Link href="/" className="text-sm text-gray-500">
        ← FillMyRoom
      </Link>

      <div>
        <h1 className="text-3xl font-bold">Tonight in {town} 🌙</h1>
        <p className="text-gray-600">
          {loading
            ? "Finding empty rooms…"
            : `${offers.length} ${offers.length === 1 ? "place" : "places"} still empty tonight`}
        </p>
      </div>

      {error && <p className="text-red-600 text-sm">Something went wrong: {error}</p>}

      {!loading && offers.length === 0 && !error && (
        <div className="border rounded-2xl p-8 text-center text-gray-500">
          No rooms posted in {town} yet tonight. Check again in a little while.
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        {offers.map((o) => {
          const p = o.properties;
          const whole = p.property_type === "farmhouse" || p.property_type === "villa";
          const saving = p.normal_price - o.price;
          return (
            <div key={o.id} className="border rounded-2xl p-5 flex flex-col gap-2 shadow-sm">
              <p className="text-xs uppercase tracking-wide text-indigo-600 font-semibold">
                {TYPE_LABEL[p.property_type] ?? p.property_type}
              </p>
              <h2 className="text-lg font-bold">{p.name}</h2>
              {p.address && <p className="text-sm text-gray-500">{p.address}</p>}

              <p className="mt-1">
                <span className="text-2xl font-bold">₹{o.price.toLocaleString("en-IN")}</span>{" "}
                <span className="text-sm text-gray-500 line-through">
                  ₹{p.normal_price.toLocaleString("en-IN")}
                </span>
              </p>
              {saving > 0 && (
                <p className="text-sm text-green-700">
                  You save ₹{saving.toLocaleString("en-IN")}
                </p>
              )}

              <p className="text-sm text-gray-600">
                {whole ? `Up to ${p.max_guests} guests` : `${o.rooms_left} room(s) left`} · Check
                in by {o.latest_checkin}
              </p>

              <Link
                href={`/book/${o.id}`}
                className="mt-2 bg-indigo-600 text-white text-center rounded-lg py-3 font-semibold"
              >
                Request to book
              </Link>
            </div>
          );
        })}
      </div>
    </main>
  );
}