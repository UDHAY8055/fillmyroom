"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { fmtDay, nightsBetween } from "@/lib/dates";
import { addTrip } from "@/lib/local";
import { rupees } from "@/lib/listing";
import PaymentLines from "@/components/PaymentLines";
import TelegramUpdates from "@/components/TelegramUpdates";

type Res = {
  status: "awaiting_payment" | "pending" | "confirmed" | "rejected" | "cancelled" | "expired";
  guest_name: string;
  arrival_time: string;
  check_in: string;
  check_out: string;
  guests: number;
  nightly_price: number;
  total_price: number;
  property_id: string;
  property_name: string;
  town: string;
  address: string;
  owner_phone: string | null;
  photo: string | null;
  started: boolean;
  reviewed: boolean;
  pay_total?: number | null;
  pay_fee?: number | null;
  pay_status?: string | null;
  pay_mode?: string | null;
  refund_amount?: number | null;
  refund_note?: string | null;
};

const STATUS = {
  pending: { icon: "⏳", title: "Waiting for the owner", text: "The owner will check the dates and call you. This page updates by itself.", cls: "bg-amber-50 border-amber-200" },
  confirmed: { icon: "✅", title: "Your stay is confirmed", text: "See you soon! Call the owner if your plans change.", cls: "bg-green-50 border-green-200" },
  rejected: { icon: "❌", title: "The owner couldn't take these dates", text: "Sorry! Your payment is refunded in full. Try other dates or another place nearby.", cls: "bg-gray-50 border-line" },
  expired: { icon: "⌛", title: "The owner didn't answer in time", text: "Sorry about that. Your payment is refunded in full.", cls: "bg-gray-50 border-line" },
  awaiting_payment: { icon: "💳", title: "Payment not completed", text: "This request wasn't paid, so it wasn't sent to the owner. Please book again.", cls: "bg-gray-50 border-line" },
  cancelled: { icon: "🚫", title: "You cancelled this stay", text: "No problem. The owner has been freed up.", cls: "bg-gray-50 border-line" },
};

// Status page for a planned stay (private link)
export default function ReservationPage() {
  const { id } = useParams<{ id: string }>();
  const [r, setR] = useState<Res | null | undefined>(undefined);
  const [isNew, setIsNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [reviewMsg, setReviewMsg] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabase.rpc("get_reservation", { p_id: id });
    const found = (data as Res[] | null)?.[0] ?? null;
    if (found) addTrip(id, "stay");
    setR(found);
  }, [id]);

  useEffect(() => {
    setIsNew(new URLSearchParams(window.location.search).get("new") === "1");
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  async function cancel() {
    const paid = r?.pay_status === "paid";
    const msg = !paid
      ? "Cancel this stay?"
      : r?.status === "confirmed"
        ? `Cancel this stay? You'll get ${rupees(r.total_price)} back. The ${rupees(r.pay_fee ?? 0)} booking fee isn't refunded once the owner has confirmed.`
        : `Cancel this request? You'll get the full ${rupees(r?.pay_total ?? 0)} back.`;
    if (!window.confirm(msg)) return;
    setBusy(true);
    await supabase.rpc("cancel_reservation", { p_id: id });
    setBusy(false);
    load();
  }

  async function sendReview(e: React.FormEvent) {
    e.preventDefault();
    if (stars < 1) {
      setReviewMsg("Tap the stars to rate your stay.");
      return;
    }
    const { data, error } = await supabase.rpc("add_stay_review", {
      p_reservation: id,
      p_rating: stars,
      p_comment: comment,
    });
    if (error || data !== "ok") setReviewMsg("Could not send your review. Please try again.");
    else {
      setReviewMsg("");
      load();
    }
  }

  if (r === undefined) {
    return (
      <main className="max-w-md mx-auto px-5 py-14 w-full animate-pulse">
        <div className="h-32 rounded-3xl bg-gray-100" />
      </main>
    );
  }

  if (r === null) {
    return (
      <main className="max-w-md mx-auto px-5 py-16 w-full text-center">
        <div className="text-4xl">🔍</div>
        <h1 className="mt-3 text-2xl font-bold">Booking not found</h1>
        <Link href="/" className="inline-block mt-6 bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition">
          Back to home
        </Link>
      </main>
    );
  }

  const s = STATUS[r.status] ?? STATUS.pending;
  const nights = nightsBetween(r.check_in, r.check_out);
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.property_name}, ${r.address}, ${r.town}`)}`;

  return (
    <main className="max-w-md mx-auto px-5 py-10 w-full">
      {isNew && r.status === "pending" && (
        <div className="mb-5 text-center">
          <p className="text-4xl">🎉</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Request sent!</h1>
          <p className="text-muted">You&apos;ll see the answer here. Save this page.</p>
        </div>
      )}

      <div className={`rounded-3xl border p-6 ${s.cls}`}>
        <div className="text-4xl">{s.icon}</div>
        <h2 className="mt-3 text-2xl font-bold tracking-tight">{s.title}</h2>
        <p className="mt-1 text-sm text-muted">{s.text}</p>
        {r.status === "confirmed" && r.owner_phone && (
          <div className="mt-5 grid grid-cols-2 gap-3">
            <a href={`tel:${r.owner_phone}`} className="bg-clay hover:bg-clay-dark text-white text-center font-semibold rounded-xl py-3 transition">
              📞 Call owner
            </a>
            <a href={maps} target="_blank" rel="noopener noreferrer" className="bg-white border border-gray-300 text-center font-semibold rounded-xl py-3 hover:bg-gray-50">
              🗺️ Directions
            </a>
            <p className="col-span-2 text-center text-sm text-muted">Owner&apos;s number: {r.owner_phone}</p>
          </div>
        )}
      </div>

      <div className="mt-5 rounded-3xl border border-line shadow-[0_6px_20px_rgba(0,0,0,0.06)] p-6">
        {r.photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.photo} alt="" className="mb-4 w-full aspect-[16/9] rounded-2xl object-cover" />
        )}
        <Link href={`/stay/${r.property_id}`} className="text-lg font-semibold hover:underline">
          {r.property_name}
        </Link>
        <p className="text-sm text-muted">📍 {r.address}, {r.town}</p>
        <div className="mt-5 space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-muted">Guest</span><span className="font-semibold">{r.guest_name}</span></div>
          <div className="flex justify-between"><span className="text-muted">Check-in</span><span className="font-semibold">{fmtDay(r.check_in, true)}</span></div>
          <div className="flex justify-between"><span className="text-muted">Checkout</span><span className="font-semibold">{fmtDay(r.check_out, true)}, 11 AM</span></div>
          <div className="flex justify-between"><span className="text-muted">Guests</span><span className="font-semibold">{r.guests}</span></div>
          <div className="flex justify-between"><span className="text-muted">Arriving</span><span className="font-semibold">{r.arrival_time}</span></div>
          <div className="flex justify-between"><span className="text-muted">{rupees(r.nightly_price)} × {nights} night{nights > 1 ? "s" : ""}</span><span>{rupees(r.total_price)}</span></div>
          <PaymentLines
            room={r.total_price}
            total={r.pay_total}
            fee={r.pay_fee}
            status={r.pay_status}
            mode={r.pay_mode}
            refundAmount={r.refund_amount}
            refundNote={r.refund_note}
          />
          <div className="flex justify-between text-xs text-muted pt-1"><span>Booking ID</span><span>{id.slice(0, 8).toUpperCase()}</span></div>
        </div>
      </div>

      {(r.status === "pending" || (r.status === "confirmed" && !r.started)) && <TelegramUpdates kind="stay" id={id} />}

      {/* Review (once a confirmed stay has started) */}
      {r.status === "confirmed" && r.started && !r.reviewed && (
        <form onSubmit={sendReview} className="mt-5 rounded-3xl border border-line p-6">
          <h2 className="text-lg font-semibold">How was your stay?</h2>
          <p className="text-sm text-muted">Your review helps other travellers choose.</p>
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
            placeholder="Was it clean? Was the host helpful? How was the view?"
            className="mt-3 w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-ink"
          />
          {reviewMsg && <p className="mt-2 text-sm text-red-600">{reviewMsg}</p>}
          <button className="mt-3 w-full bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl py-3 transition">
            Post review
          </button>
        </form>
      )}
      {r.reviewed && <p className="mt-5 text-center text-sm text-muted">⭐ Thanks for reviewing your stay!</p>}

      {(r.status === "pending" || (r.status === "confirmed" && !r.started)) && (
        <button onClick={cancel} disabled={busy} className="mt-5 w-full rounded-xl border border-gray-300 py-3 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50">
          {busy ? "Cancelling…" : "Cancel stay"}
        </button>
      )}

      <Link href="/trips" className="mt-5 block text-center text-sm font-semibold underline">
        See all your trips
      </Link>
      <div className="mt-3 text-center">
        <button
          onClick={() => {
            navigator.clipboard.writeText(window.location.href);
            setCopied(true);
          }}
          className="text-sm text-muted underline"
        >
          {copied ? "Link copied ✓" : "Copy link to this page"}
        </button>
      </div>
    </main>
  );
}
