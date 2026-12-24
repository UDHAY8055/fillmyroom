"use client";

import { useCallback, useRef, useState } from "react";
import type { PaymentStart } from "@/lib/payments";
import { rupees } from "@/lib/listing";

// Shown only while Razorpay isn't connected: a clearly-labelled practice payment
export function useDemoPay() {
  const [open, setOpen] = useState<PaymentStart | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const ask = useCallback(
    (s: PaymentStart) =>
      new Promise<boolean>((resolve) => {
        resolver.current = resolve;
        setOpen(s);
      }),
    []
  );

  const done = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setOpen(null);
  };

  const modal = open ? (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center" onClick={() => done(false)}>
      <div onClick={(e) => e.stopPropagation()} className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-2xl">
        <p className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">Demo payment</p>
        <h2 className="mt-3 text-xl font-semibold">Pay {rupees(open.total)}</h2>
        <p className="mt-1 text-sm text-muted">{open.description}</p>
        <div className="mt-5 space-y-2 text-[15px]">
          <div className="flex justify-between">
            <span>Room</span>
            <span>{rupees(open.room_amount)}</span>
          </div>
          <div className="flex justify-between">
            <span>Booking fee</span>
            <span>{rupees(open.fee)}</span>
          </div>
          <div className="flex justify-between border-t border-line pt-2 font-semibold">
            <span>Total</span>
            <span>{rupees(open.total)}</span>
          </div>
        </div>
        <p className="mt-5 rounded-xl bg-[#F7F7F7] p-3 text-sm">
          Online payments are in demo mode while the payment gateway is being set up. <b>No real money is taken.</b> Tap below to
          complete the booking as if you&apos;d paid.
        </p>
        <button onClick={() => done(true)} className="mt-5 w-full rounded-xl bg-clay py-3.5 font-semibold text-white hover:bg-clay-dark">
          Complete demo payment
        </button>
        <button onClick={() => done(false)} className="mt-2 w-full rounded-xl py-3 font-semibold hover:bg-gray-100">
          Cancel
        </button>
      </div>
    </div>
  ) : null;

  return { ask, modal };
}
