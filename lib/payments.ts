"use client";

// Online payments: start a booking / stay request on the server, then pay with Razorpay
// (or a clearly-labelled demo payment while Razorpay keys aren't set up yet).
export const BOOKING_FEE = 49;

export type PaymentStart = {
  payment: string;
  kind: "booking" | "reservation";
  id: string;
  mode: "razorpay" | "demo";
  key_id: string | null;
  order_id: string | null;
  amount: number; // paise
  total: number; // rupees
  room_amount: number;
  fee: number;
  description: string;
  prefill: { name: string; contact: string };
};

type RazorpayResponse = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };

const URL = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/payments`;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

async function call<T>(body: Record<string, unknown>): Promise<T> {
  let r: Response;
  try {
    r = await fetch(URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: KEY, Authorization: `Bearer ${KEY}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Couldn't reach the server. Check your connection and try again.");
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok || data.error) throw new Error(data.error ?? "Something went wrong. Please try again.");
  return data as T;
}

let scriptLoading: Promise<void> | null = null;
function loadCheckout(): Promise<void> {
  if ((window as unknown as { Razorpay?: unknown }).Razorpay) return Promise.resolve();
  if (!scriptLoading) {
    scriptLoading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://checkout.razorpay.com/v1/checkout.js";
      s.onload = () => resolve();
      s.onerror = () => {
        scriptLoading = null;
        reject(new Error("Couldn't load the payment window. Check your connection and try again."));
      };
      document.body.appendChild(s);
    });
  }
  return scriptLoading;
}

function openRazorpay(s: PaymentStart): Promise<RazorpayResponse> {
  return new Promise((resolve, reject) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const RZP = (window as any).Razorpay;
    const rzp = new RZP({
      key: s.key_id,
      amount: s.amount,
      currency: "INR",
      name: "FillMyRoom",
      description: s.description,
      order_id: s.order_id,
      prefill: s.prefill,
      theme: { color: "#A65A35" },
      handler: (resp: RazorpayResponse) => resolve(resp),
      modal: { ondismiss: () => reject(new Error("Payment cancelled. You haven't been charged.")) },
    });
    rzp.open();
  });
}

/**
 * Full checkout: creates the unpaid booking/request, takes payment, verifies it.
 * `askDemo` is shown only in demo mode (no Razorpay keys yet) and must resolve true to continue.
 * Returns where to go next.
 */
export async function checkout(
  startBody: Record<string, unknown>,
  askDemo: (s: PaymentStart) => Promise<boolean>
): Promise<{ kind: "booking" | "reservation"; id: string }> {
  const s = await call<PaymentStart>(startBody);
  if (s.mode === "demo") {
    const ok = await askDemo(s);
    if (!ok) throw new Error("Payment cancelled. You haven't been charged.");
    return call({ action: "confirm", payment: s.payment, demo: true });
  }
  await loadCheckout();
  const resp = await openRazorpay(s);
  return call({ action: "confirm", payment: s.payment, ...resp });
}
