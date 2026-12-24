// FillMyRoom online payments (Razorpay), with a demo mode when no Razorpay keys are set.
// Actions:
//   start_booking  – tonight deal: create booking (unpaid) + payment order
//   start_stay     – planned stay: create stay request (unpaid) + payment order
//   confirm        – verify Razorpay signature (or demo), capture, mark paid → host can now see it
//   refund         – refund a payment the database marked refund_pending (idempotent)
// Guests pay room price + BOOKING_FEE. Hosts keep 100% of the room price.
import { createClient } from "npm:@supabase/supabase-js@2";

const BOOKING_FEE = 49; // rupees per booking
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const KEY_ID = Deno.env.get("RAZORPAY_KEY_ID") ?? "";
const KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET") ?? "";
const LIVE = !!(KEY_ID && KEY_SECRET);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const fail = (error: string, status = 400) => json({ error }, status);

const tonight = () => new Date(Date.now() - 6 * 3600_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const UUID = /^[0-9a-f-]{36}$/i;
const clean = (s: unknown, max: number) => (typeof s === "string" ? s.trim().slice(0, max) : "");
// Has a deal's latest check-in ("11:00 PM", "2:00 AM") passed for its night?
function checkinPassed(latest: string | null, night: string) {
  const m = (latest ?? "").match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return false;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  const [y, mo, d] = night.split("-").map(Number);
  return Date.now() > Date.UTC(y, mo - 1, h < 6 ? d + 1 : d, h, Number(m[2])) - 5.5 * 3600_000;
}

// ---------- Razorpay REST ----------
async function rzp(path: string, method: "GET" | "POST", body?: unknown) {
  const auth = "Basic " + btoa(KEY_ID + ":" + KEY_SECRET);
  const r = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = data?.error ?? {};
    console.error("razorpay", method, path, r.status, JSON.stringify(data));
    throw new Error([e.description ?? `Razorpay ${r.status}`, e.reason, e.field, e.step].filter((x) => x && x !== "NA").join(" | "));
  }
  return data;
}

async function hmacHex(message: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Creates the payment row (+ Razorpay order) for a new unpaid booking / stay request
async function openPayment(target: { booking_id?: string; reservation_id?: string }, roomAmount: number, description: string, guest: { name: string; phone: string }) {
  const total = roomAmount + BOOKING_FEE;
  const { data: pay, error } = await db
    .from("payments")
    .insert({ ...target, room_amount: roomAmount, fee: BOOKING_FEE, total, mode: LIVE ? "razorpay" : "demo" })
    .select("id")
    .single();
  if (error) throw error;
  let order_id: string | null = null;
  if (LIVE) {
    const order = await rzp("/orders", "POST", {
      amount: total * 100,
      currency: "INR",
      receipt: pay.id.slice(0, 40),
      notes: { payment: pay.id, ...target },
    });
    order_id = order.id;
    await db.from("payments").update({ order_id }).eq("id", pay.id);
  }
  return {
    payment: pay.id,
    mode: LIVE ? "razorpay" : "demo",
    key_id: LIVE ? KEY_ID : null,
    order_id,
    amount: total * 100,
    room_amount: roomAmount,
    fee: BOOKING_FEE,
    total,
    description,
    prefill: { name: guest.name, contact: guest.phone },
  };
}

function readGuest(b: Record<string, unknown>) {
  const name = clean(b.guest_name, 80);
  const phone = clean(b.guest_phone, 20).replace(/[^\d+ ]/g, "");
  const arrival = clean(b.arrival_time, 30);
  const guests = Math.round(Number(b.guests));
  if (name.length < 2) throw new Error("Please enter your name.");
  if (phone.replace(/\D/g, "").length < 10) throw new Error("Please enter a valid 10-digit phone number.");
  if (!arrival) throw new Error("Please choose your arrival time.");
  if (!Number.isFinite(guests) || guests < 1 || guests > 30) throw new Error("Please choose the number of guests.");
  return { name, phone, arrival, guests };
}

// ---------- actions ----------
async function startBooking(b: Record<string, unknown>) {
  const offerId = clean(b.offer_id, 40);
  if (!UUID.test(offerId)) return fail("This room is no longer available.");
  const g = readGuest(b);
  const { data: offer } = await db
    .from("tonight_offers")
    .select("id, price, rooms_left, offer_date, latest_checkin, properties!inner(name, town, approved, max_guests)")
    .eq("id", offerId)
    .maybeSingle();
  // deno-lint-ignore no-explicit-any
  const o = offer as any;
  if (!o || !o.properties.approved || o.rooms_left < 1 || o.offer_date !== tonight()) return fail("This room is no longer available.");
  if (g.guests > o.properties.max_guests) return fail(`This place fits up to ${o.properties.max_guests} guests.`);
  if (checkinPassed(o.latest_checkin, o.offer_date)) return fail(`Check-in here closed at ${o.latest_checkin}. Please pick a place with a later check-in.`);

  const { data: booking, error } = await db
    .from("bookings")
    .insert({ offer_id: offerId, guest_name: g.name, guest_phone: g.phone, arrival_time: g.arrival, guests: g.guests })
    .select("id")
    .single();
  if (error) return fail("Could not start your booking. Please try again.", 500);
  try {
    const p = await openPayment({ booking_id: booking.id }, o.price, `Tonight at ${o.properties.name}, ${o.properties.town}`, g);
    return json({ ...p, kind: "booking", id: booking.id });
  } catch (e) {
    await db.from("bookings").delete().eq("id", booking.id);
    console.error("start_booking:", (e as Error).message);
    return fail("Payments are unavailable right now. Please try again in a minute.", 502);
  }
}

async function startStay(b: Record<string, unknown>) {
  const propertyId = clean(b.property_id, 40);
  const checkIn = clean(b.check_in, 10);
  const checkOut = clean(b.check_out, 10);
  if (!UUID.test(propertyId) || !/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut)) return fail("Please pick your dates again.");
  const g = readGuest(b);
  const { data: taken } = await db.rpc("unavailable_nights", { p_property: propertyId, p_from: checkIn, p_to: checkOut });
  if (taken && (taken as unknown[]).length) return fail("Some of these nights were just booked. Please choose other dates.");
  const { data: r, error } = await db
    .from("reservations")
    .insert({ property_id: propertyId, check_in: checkIn, check_out: checkOut, guests: g.guests, guest_name: g.name, guest_phone: g.phone, arrival_time: g.arrival })
    .select("id, total_price, properties(name, town)")
    .single();
  if (error) {
    const msg = /passed|nights|far ahead|Too many|not available/i.test(error.message) ? error.message : "Could not start your request. Please try again.";
    return fail(msg);
  }
  try {
    // deno-lint-ignore no-explicit-any
    const prop = (r as any).properties;
    const p = await openPayment({ reservation_id: r.id }, r.total_price, `Stay at ${prop?.name ?? "FillMyRoom"}, ${checkIn} to ${checkOut}`, g);
    return json({ ...p, kind: "reservation", id: r.id });
  } catch (e) {
    await db.from("reservations").delete().eq("id", r.id);
    console.error("start_stay:", (e as Error).message);
    return fail("Payments are unavailable right now. Please try again in a minute.", 502);
  }
}

async function confirm(b: Record<string, unknown>) {
  const payId = clean(b.payment, 40);
  if (!UUID.test(payId)) return fail("Unknown payment.");
  const { data: pay } = await db.from("payments").select("*").eq("id", payId).maybeSingle();
  if (!pay) return fail("Unknown payment.");
  const kind = pay.booking_id ? "booking" : "reservation";
  const id = pay.booking_id ?? pay.reservation_id;
  if (pay.status !== "created") return json({ ok: true, kind, id }); // already done

  let paymentId: string | null = null;
  if (pay.mode === "razorpay") {
    const orderId = clean(b.razorpay_order_id, 60);
    paymentId = clean(b.razorpay_payment_id, 60);
    const signature = clean(b.razorpay_signature, 128);
    if (!LIVE || orderId !== pay.order_id || !paymentId || !signature) return fail("Payment could not be verified.");
    if ((await hmacHex(`${orderId}|${paymentId}`, KEY_SECRET)) !== signature) return fail("Payment could not be verified.");
    const rp = await rzp(`/payments/${paymentId}`, "GET");
    if (rp.order_id !== pay.order_id || rp.amount !== pay.total * 100) return fail("Payment amount mismatch.");
    if (rp.status === "authorized") await rzp(`/payments/${paymentId}/capture`, "POST", { amount: rp.amount, currency: "INR" });
    else if (rp.status !== "captured") return fail("Payment was not completed.");
  } else if (LIVE || b.demo !== true) {
    return fail("Payment could not be verified."); // demo payments only while Razorpay is not set up
  }

  const { data: claimed } = await db
    .from("payments")
    .update({ status: "paid", payment_id: paymentId, paid_at: new Date().toISOString() })
    .eq("id", payId)
    .eq("status", "created")
    .select("id")
    .maybeSingle();
  if (!claimed) return json({ ok: true, kind, id });

  // Now the host can see it (and gets the email alert)
  const table = kind === "booking" ? "bookings" : "reservations";
  const { data: moved } = await db.from(table).update({ status: "pending" }).eq("id", id).eq("status", "awaiting_payment").select("id").maybeSingle();
  if (!moved) {
    // checkout took too long and the request was cleared: refund in full
    await db.from("payments").update({ status: "refund_pending", refund_amount: pay.total, refund_note: "Checkout expired" }).eq("id", payId);
    await refund({ payment: payId });
    return fail("Your checkout timed out, so we're refunding your payment in full. Please book again.", 409);
  }
  return json({ ok: true, kind, id });
}

async function refund(b: Record<string, unknown>) {
  const payId = clean(b.payment, 40);
  if (!UUID.test(payId)) return fail("Unknown payment.");
  // Claim it so two calls can't refund twice
  const { data: pay } = await db
    .from("payments")
    .update({ refund_id: "processing" })
    .eq("id", payId)
    .eq("status", "refund_pending")
    .is("refund_id", null)
    .select("*")
    .maybeSingle();
  if (!pay) return json({ ok: true, skipped: true });
  try {
    let refundId = "demo";
    if (pay.mode === "razorpay" && pay.refund_amount > 0) {
      const rp = await rzp(`/payments/${pay.payment_id}`, "GET");
      console.log("refund check", pay.payment_id, rp.status, rp.amount, rp.amount_refunded, rp.captured);
      if (rp.status === "refunded" || rp.amount_refunded >= pay.refund_amount * 100) {
        await db.from("payments").update({ status: "refunded", refund_id: "already", refunded_at: new Date().toISOString() }).eq("id", payId);
        return json({ ok: true });
      }
      // Full refund: send no amount (Razorpay refunds everything); partial: send the amount
      const full = pay.refund_amount * 100 >= rp.amount;
      const r = await rzp(`/payments/${pay.payment_id}/refund`, "POST", full ? {} : { amount: pay.refund_amount * 100 });
      refundId = r.id;
    }
    await db.from("payments").update({ status: "refunded", refund_id: refundId, refunded_at: new Date().toISOString() }).eq("id", payId);
    return json({ ok: true });
  } catch (e) {
    const msg = (e as Error).message;
    console.error("refund:", msg);
    const permanent = /fully refunded|does not exist/i.test(msg);
    await db.from("payments").update({ refund_id: null, ...(permanent ? { status: "refund_failed", refund_note: `${pay.refund_note ?? ""} · ${msg}`.slice(0, 300) } : {}) }).eq("id", payId);
    return fail("Refund will be retried.", 502);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("POST only", 405);
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return fail("Bad request");
  }
  try {
    switch (b.action) {
      case "start_booking": return await startBooking(b);
      case "start_stay": return await startStay(b);
      case "confirm": return await confirm(b);
      case "refund": return await refund(b);
      case "info": return json({ mode: LIVE ? "razorpay" : "demo", fee: BOOKING_FEE });
      default: return fail("Unknown action");
    }
  } catch (e) {
    const msg = (e as Error).message;
    console.error(b.action, msg);
    // input problems come back as friendly messages
    if (/^Please /.test(msg)) return fail(msg);
    return fail("Something went wrong. Please try again.", 500);
  }
});
