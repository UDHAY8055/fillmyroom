"use client";

import { useEffect, useState } from "react";
import { botName, openTelegram } from "@/lib/telegram";
import { rupees } from "@/lib/listing";

const PRICES = [500, 800, 1000, 1500, 2000, 3000];

// Guest: "Alert me" on Telegram when tonight's rooms in this town drop under a price
export default function DealAlert({ town }: { town: string }) {
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState(1000);
  const [note, setNote] = useState("");

  useEffect(() => {
    botName().then((b) => setReady(Boolean(b)));
  }, []);
  if (!ready) return null;

  async function go() {
    setNote("");
    const err = await openTelegram("alert", { town, maxPrice: price });
    if (err) setNote(err);
    else {
      setOpen(false);
      setNote(`Tap Start in Telegram to turn on alerts for ${town}.`);
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="rounded-full border border-gray-300 px-4 py-2 text-sm font-semibold bg-white hover:border-ink"
      >
        🔔 Alert me
      </button>
      {note && !open && <p className="absolute right-0 mt-2 w-64 text-xs text-muted text-right">{note}</p>}
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-line bg-white p-4 shadow-xl">
          <p className="font-semibold">Deal alert for {town}</p>
          <p className="mt-1 text-sm text-muted">We&apos;ll message you on Telegram when a room tonight goes under:</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {PRICES.map((p) => (
              <button
                key={p}
                onClick={() => setPrice(p)}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold border ${
                  price === p ? "bg-ink text-white border-ink" : "border-gray-300 hover:border-ink"
                }`}
              >
                {rupees(p)}
              </button>
            ))}
          </div>
          <button
            onClick={go}
            className="mt-4 w-full rounded-xl bg-[#229ED9] hover:bg-[#1b8cc2] text-white font-semibold py-2.5 text-sm"
          >
            Turn on in Telegram
          </button>
          <p className="mt-2 text-xs text-muted">Alerts come 3 PM – 2 AM. Stop anytime with /stop.</p>
        </div>
      )}
    </div>
  );
}
