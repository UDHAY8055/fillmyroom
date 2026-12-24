"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { stayDates } from "@/lib/night";
import { slugify } from "@/lib/places";
import { addTrip } from "@/lib/local";
import PaymentLines from "@/components/PaymentLines";
import TelegramUpdates from "@/components/TelegramUpdates";

type Booking = {
  status: "awaiting_payment" | "pending" | "confirmed" | "rejected" | "cancelled" | "expired";
  guest_name: string;
  arrival_time: string;
  offer_date: string;
  price: number;
  property_id: string;
  property_name: string;
  town: string;
  address: string;
  owner_phone: string | null;
  reviewed: boolean;
  guests?: number;
  photo?: string | null;
  pay_total?: number | null;
  pay_fee?: number | null;
  pay_status?: string | null;
  pay_mode?: string | null;
  refund_amount?: number | null;
  refund_note?: string | null;
};

const STATUS = {
  pending: {
    icon: "⏳",
    title: "Waiting for the owner",
    text: "Owners usually reply within 15 minutes. This page updates by itself.",
    cls: "bg-amber-50 border-amber-200",
  },
  confirmed: {
    icon: "✅",
    title: "Your room is confirmed",
    text: "See you tonight! Call the owner if your plans change.",
    cls: "bg-green-50 border-green-200",
  },
  rejected: {
    icon: "❌",
    title: "The owner couldn't take this booking",
    text: "Sorry! The room may have just been filled. Your payment is refunded in full. There may be other rooms nearby.",
    cls: "bg-gray-50 border-line",
  },
  cancelled: {
    icon: "🚫",
    title: "You cancelled this booking",
    text: "No problem. The room has been given back to the owner.",
    cls: "bg-gray-50 border-line",
  },
  expired: {
    icon: "⌛",
    title: "The owner didn't answer in time",
    text: "Sorry about that. Your payment is refunded in full.",
    cls: "bg-gray-50 border-line",
  },
  awaiting_payment: {
    icon: "💳",
    title: "Payment not completed",
    text: "This booking wasn't paid, so it wasn't sent to the owner. Please book again.",
    cls: "bg-gray-50 border-line",
  },
};

const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");

export default function BookingStatusPage() {
  const { id } = useParams<{ id: string }>();
  const [b, setB] = useState<Booking | null | undefined>(undefined);
  const [copied, setCopied] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [reviewMsg, setReviewMsg] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabase.rpc("get_booking", { p_id: id });
    const found = (data as Booking[] | null)?.[0] ?? null;
    if (found) addTrip(id); // remember it in Trips on this device
    setB(found);
  }, [id]);

  useEffect(() => {
    setIsNew(new URLSearchParams(window.location.search).get("new") === "1");
  }, []);

  // Load now, then check again every 20 seconds
  useEffect(() => {
    load();
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, [load]);

  async function cancel() {
    const paid = b?.pay_status === "paid";
    const msg = !paid
      ? "Cancel this booking? The owner will get the room back."
      : b?.status === "confirmed"
        ? `Cancel this booking? You'll get ${rupees(b.price)} back. The ${rupees(b.pay_fee ?? 0)} booking fee isn't refunded once the owner has confirmed.`
        : `Cancel this booking? You'll get the full ${rupees(b?.pay_total ?? 0)} back.`;
    if (!window.confirm(msg)) return;
    setCancelling(true);
    await supabase.rpc("cancel_booking", { p_id: id });
    setCancelling(false);
    load();
  }

  async function sendReview(e: React.FormEvent) {
    e.preventDefault();
    if (stars < 1) {
      setReviewMsg("Tap the stars to rate your stay.");
      return;
    }
    const { data, error } = await supabase.rpc("add_review", {
      p_booking: id,
      p_rating: stars,
      p_comment: comment,
    });
    if (error || data !== "ok") setReviewMsg("Could not send your review. Please try again.");
    else {
      setReviewMsg("");
      load();
    }
  }

  if (b === undefined) {
    return (
      <main className="max-w-md mx-auto px-5 py-14 w-full animate-pulse">
        <div className="h-32 rounded-3xl bg-gray-100" />
        <div className="mt-4 h-48 rounded-3xl bg-gray-100" />
      </main>
    );
  }

  if (b === null) {
    return (
      <main className="max-w-md mx-auto px-5 py-16 w-full text-center">
        <div className="text-4xl">🔍</div>
        <h1 className="mt-3 text-2xl font-bold">Booking not found</h1>
        <p className="mt-1 text-muted">Please check the link, or the booking may have been removed.</p>
        <Link
          href="/"
          className="inline-block mt-6 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition"
        >
          Back to home
        </Link>
      </main>
    );
  }

  const s = STATUS[b.status] ?? STATUS.pending;
  const stay = stayDates(b.offer_date);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${b.property_name}, ${b.address}, ${b.town}`
  )}`;

  return (
    <main className="max-w-md mx-auto px-5 py-10 w-full">
      {isNew && b.status === "pending" && (
        <div className="mb-5 text-center">
          <p className="text-4xl">🎉</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Request sent!</h1>
          <p className="text-muted">Keep this page open. It turns green as soon as the owner accepts.</p>
        </div>
      )}

      {/* Status */}
      <div className={`rounded-3xl border p-6 ${s.cls}`}>
        <div className="text-4xl">{s.icon}</div>
        <h1 className="mt-3 text-2xl font-bold tracking-tight">{s.title}</h1>
        <p className="mt-1 text-sm text-muted">{s.text}</p>

        {b.status === "confirmed" && b.owner_phone && (
          <div className="mt-5 grid grid-cols-2 gap-3">
            <a
              href={`tel:${b.owner_phone}`}
              className="bg-clay hover:bg-clay-dark text-white text-center font-semibold rounded-xl py-3 transition"
            >
              📞 Call owner
            </a>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white border border-gray-300 text-center font-semibold rounded-xl py-3 hover:bg-gray-50"
            >
              🗺️ Directions
            </a>
            <p className="col-span-2 text-center text-sm text-muted">Owner&apos;s number: {b.owner_phone}</p>
          </div>
        )}

        {b.status === "rejected" && (
          <Link
            href={`/tonight/${slugify(b.town)}`}
            className="mt-5 block bg-clay hover:bg-clay-dark text-white text-center font-semibold rounded-xl py-3 transition"
          >
            Find another room in {b.town}
          </Link>
        )}
      </div>

      {/* Details */}
      <div className="mt-5 rounded-3xl border border-line shadow-[0_6px_20px_rgba(0,0,0,0.06)] p-6">
        {b.photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={b.photo} alt="" className="mb-4 w-full aspect-[16/9] rounded-2xl object-cover" />
        )}
        <Link href={`/stay/${b.property_id}`} className="text-lg font-semibold hover:underline">
          {b.property_name}
        </Link>
        <p className="text-sm text-muted">
          📍 {b.address}, {b.town}
        </p>
        <div className="mt-5 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted">Guest</span>
            <span className="font-semibold">{b.guest_name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Stay</span>
            <span className="font-semibold">Night of {stay.checkIn}</span>
          </div>
          {b.guests ? (
            <div className="flex justify-between">
              <span className="text-muted">Guests</span>
              <span className="font-semibold">{b.guests}</span>
            </div>
          ) : null}
          <div className="flex justify-between">
            <span className="text-muted">Arriving around</span>
            <span className="font-semibold">{b.arrival_time}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Check out by</span>
            <span className="font-semibold">11 AM, {stay.checkOut}</span>
          </div>
          <PaymentLines
            room={b.price}
            total={b.pay_total}
            fee={b.pay_fee}
            status={b.pay_status}
            mode={b.pay_mode}
            refundAmount={b.refund_amount}
            refundNote={b.refund_note}
          />
          <div className="flex justify-between text-xs text-muted pt-1">
            <span>Booking ID</span>
            <span>{id.slice(0, 8).toUpperCase()}</span>
          </div>
        </div>
      </div>

      {(b.status === "pending" || b.status === "confirmed") && <TelegramUpdates kind="booking" id={id} />}

      {/* Review (after a confirmed stay) */}
      {b.status === "confirmed" && !b.reviewed && (
        <form onSubmit={sendReview} className="mt-5 rounded-3xl border border-line p-6">
          <h2 className="text-lg font-semibold">How was your stay?</h2>
          <p className="text-sm text-muted">Your review helps other late travellers.</p>
          <div className="mt-3 flex gap-1" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                type="button"
                key={n}
                onClick={() => setStars(n)}
                aria-label={`${n} star${n > 1 ? "s" : ""}`}
                className={`text-3xl leading-none ${n <= stars ? "text-clay" : "text-gray-300"}`}
              >
                ★
              </button>
            ))}
          </div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Was it clean? Was the owner helpful at night?"
            className="mt-3 w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-ink"
          />
          {reviewMsg && <p className="mt-2 text-sm text-red-600">{reviewMsg}</p>}
          <button className="mt-3 w-full bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl py-3 transition">
            Post review
          </button>
        </form>
      )}
      {b.reviewed && (
        <p className="mt-5 text-center text-sm text-muted">⭐ Thanks for reviewing your stay!</p>
      )}

      {(b.status === "pending" || b.status === "confirmed") && (
        <button
          onClick={cancel}
          disabled={cancelling}
          className="mt-5 w-full rounded-xl border border-gray-300 py-3 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50"
        >
          {cancelling ? "Cancelling…" : "Cancel booking"}
        </button>
      )}

      <Link href="/trips" className="mt-5 block text-center text-sm font-semibold underline">
        See all your trips
      </Link>

      {/* Save the link */}
      <div className="mt-5 text-center">
        <button
          onClick={() => {
            navigator.clipboard.writeText(window.location.href);
            setCopied(true);
          }}
          className="text-sm font-semibold underline"
        >
          {copied ? "Link copied ✓" : "Copy link to this page"}
        </button>
        <p className="mt-1 text-xs text-muted">Bookmark or save this link to check your booking anytime.</p>
      </div>
    </main>
  );
}
