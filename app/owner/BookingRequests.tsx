"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

type Booking = {
  id: string;
  guest_name: string;
  guest_phone: string;
  arrival_time: string;
  guests?: number;
  status: "awaiting_payment" | "pending" | "confirmed" | "rejected" | "cancelled" | "expired";
  created_at: string;
};

const STATUS_STYLE = {
  pending: { label: "Waiting", cls: "bg-amber-50 text-amber-700" },
  confirmed: { label: "Confirmed", cls: "bg-green-50 text-green-700" },
  rejected: { label: "Declined", cls: "bg-gray-100 text-muted" },
  cancelled: { label: "Cancelled by guest", cls: "bg-gray-100 text-muted" },
  expired: { label: "Expired (not answered)", cls: "bg-gray-100 text-muted" },
  awaiting_payment: { label: "Not paid", cls: "bg-gray-100 text-muted" },
};

export default function BookingRequests({
  offerId,
  roomsLeft,
  onRoomsLeftChange,
}: {
  offerId: string;
  roomsLeft: number;
  onRoomsLeftChange: (n: number) => void;
}) {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const roomsRef = useRef(roomsLeft);
  roomsRef.current = roomsLeft;
  const changeRef = useRef(onRoomsLeftChange);
  changeRef.current = onRoomsLeftChange;

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("bookings")
      .select("id, guest_name, guest_phone, arrival_time, guests, status, created_at")
      .eq("offer_id", offerId)
      .order("created_at");
    setBookings((data as Booking[]) ?? []);
    // Rooms can come back when a guest cancels, so re-read the count too
    const { data: offer } = await supabase
      .from("tonight_offers")
      .select("rooms_left")
      .eq("id", offerId)
      .maybeSingle();
    if (offer && typeof offer.rooms_left === "number" && offer.rooms_left !== roomsRef.current) {
      changeRef.current(offer.rooms_left);
    }
  }, [offerId]);

  // Check for new requests every 30 seconds
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);

  async function accept(b: Booking) {
    if (roomsLeft < 1) return;
    setBusyId(b.id);
    setError("");
    const { data, error } = await supabase.rpc("accept_booking", { p_id: b.id });
    if (error) setError(error.message);
    else if (data === "full") setError("No rooms left for tonight.");
    else if (data !== "confirmed") setError(`Could not accept (${data}).`);
    setBusyId("");
    load();
  }

  async function decline(b: Booking) {
    setBusyId(b.id);
    setError("");
    const { error } = await supabase
      .from("bookings")
      .update({ status: "rejected" })
      .eq("id", b.id)
      .eq("status", "pending");
    if (error) setError(error.message);
    setBusyId("");
    load();
  }

  const waiting = bookings?.filter((b) => b.status === "pending").length ?? 0;

  return (
    <div className="rounded-3xl border border-line shadow-[0_6px_20px_rgba(0,0,0,0.06)] p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Booking requests</h2>
          <p className="text-sm text-muted">
            {bookings === null ? "Loading…" : waiting > 0 ? `${waiting} waiting for you` : "No new requests"}
          </p>
        </div>
        <button
          onClick={load}
          className="text-sm font-semibold rounded-full border border-gray-300 px-4 py-2 hover:bg-gray-50"
        >
          ↻ Refresh
        </button>
      </div>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      {bookings !== null && bookings.length === 0 && (
        <div className="mt-5 rounded-2xl bg-gray-50 p-6 text-center text-sm text-muted">
          No requests yet. Travellers arriving late will see your room now. Tap Refresh to check.
        </div>
      )}

      <div className="mt-5 space-y-3">
        {bookings?.map((b) => {
          const s = STATUS_STYLE[b.status] ?? STATUS_STYLE.pending;
          return (
            <div key={b.id} className="rounded-2xl border border-line p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 shrink-0 rounded-full bg-clay-light text-clay font-bold grid place-items-center">
                    {b.guest_name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold truncate">{b.guest_name}</h3>
                    <p className="text-sm text-muted">
                      {b.guests ? `${b.guests} guest${b.guests > 1 ? "s" : ""} · ` : ""}arriving around {b.arrival_time}
                    </p>
                  </div>
                </div>
                <span className={`shrink-0 text-xs font-semibold rounded-full px-3 py-1 ${s.cls}`}>{s.label}</span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href={`tel:${b.guest_phone}`}
                  className="text-sm font-semibold rounded-xl border border-gray-300 px-4 py-2 hover:bg-gray-50"
                >
                  📞 {b.guest_phone}
                </a>
                {b.status === "pending" && (
                  <>
                    <button
                      onClick={() => accept(b)}
                      disabled={busyId === b.id || roomsLeft < 1}
                      className="text-sm font-semibold rounded-xl bg-clay hover:bg-clay-dark disabled:opacity-50 text-white px-4 py-2 transition"
                    >
                      {roomsLeft < 1 ? "No rooms left" : "Accept"}
                    </button>
                    <button
                      onClick={() => decline(b)}
                      disabled={busyId === b.id}
                      className="text-sm font-semibold rounded-xl border border-gray-300 px-4 py-2 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}