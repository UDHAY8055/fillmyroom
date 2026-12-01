"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Booking = {
  id: string;
  guest_name: string;
  guest_phone: string;
  arrival_time: string | null;
  status: "pending" | "confirmed" | "rejected";
  created_at: string;
};

export default function BookingRequests({
  offerId,
  roomsLeft,
  onRoomsLeftChange,
}: {
  offerId: string;
  roomsLeft: number;
  onRoomsLeftChange: (rooms: number) => void;
}) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function load() {
    const { data, error } = await supabase
      .from("bookings")
      .select("*")
      .eq("offer_id", offerId)
      .order("created_at", { ascending: true });
    if (error) setMessage(error.message);
    setBookings(data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [offerId]);

  async function accept(b: Booking) {
    if (roomsLeft < 1) return setMessage("No rooms left tonight.");
    setBusyId(b.id);
    setMessage("");

    // 1. Mark the booking as confirmed
    const { error: e1 } = await supabase
      .from("bookings")
      .update({ status: "confirmed" })
      .eq("id", b.id);
    if (e1) {
      setBusyId(null);
      return setMessage(e1.message);
    }

    // 2. One less room available tonight
    const newRooms = roomsLeft - 1;
    const { error: e2 } = await supabase
      .from("tonight_offers")
      .update({ rooms_left: newRooms })
      .eq("id", offerId);
    setBusyId(null);
    if (e2) return setMessage(e2.message);

    onRoomsLeftChange(newRooms);
    setBookings((prev) => prev.map((x) => (x.id === b.id ? { ...x, status: "confirmed" } : x)));
  }

  async function decline(b: Booking) {
    setBusyId(b.id);
    setMessage("");
    const { error } = await supabase
      .from("bookings")
      .update({ status: "rejected" })
      .eq("id", b.id);
    setBusyId(null);
    if (error) return setMessage(error.message);
    setBookings((prev) => prev.map((x) => (x.id === b.id ? { ...x, status: "rejected" } : x)));
  }

  return (
    <div className="border rounded-2xl p-6 flex flex-col gap-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-bold">Booking requests</h3>
        <button onClick={load} className="text-sm text-indigo-600 border rounded-lg px-3 py-1">
          Refresh
        </button>
      </div>

      {loading && <p className="text-gray-500 text-sm">Loading requests…</p>}

      {!loading && bookings.length === 0 && (
        <p className="text-gray-500 text-sm">
          No requests yet. Travellers can see your room now; requests will appear here.
        </p>
      )}

      {bookings.map((b) => (
        <div key={b.id} className="border rounded-xl p-4 flex flex-col gap-2">
          <div className="flex justify-between items-start gap-2">
            <div>
              <p className="font-semibold">{b.guest_name}</p>
              <p className="text-sm text-gray-600">
                Arriving around {b.arrival_time ?? "—"} ·{" "}
                <a href={`tel:${b.guest_phone}`} className="text-indigo-600 underline">
                  {b.guest_phone}
                </a>
              </p>
            </div>
            {b.status === "confirmed" && (
              <span className="text-xs font-semibold bg-green-100 text-green-800 rounded-full px-3 py-1">
                Confirmed
              </span>
            )}
            {b.status === "rejected" && (
              <span className="text-xs font-semibold bg-gray-100 text-gray-600 rounded-full px-3 py-1">
                Declined
              </span>
            )}
          </div>

          {b.status === "pending" && (
            <div className="flex gap-2">
              <button
                onClick={() => accept(b)}
                disabled={busyId === b.id || roomsLeft < 1}
                className="flex-1 bg-indigo-600 text-white rounded-lg py-2 font-semibold disabled:opacity-40"
              >
                Accept
              </button>
              <button
                onClick={() => decline(b)}
                disabled={busyId === b.id}
                className="flex-1 border rounded-lg py-2 font-semibold disabled:opacity-40"
              >
                Decline
              </button>
            </div>
          )}
        </div>
      ))}

      {message && <p className="text-sm text-red-600">{message}</p>}
    </div>
  );
}