"use client";

import { useEffect, useState } from "react";
import { botName, openTelegram } from "@/lib/telegram";

// Guest: get booking updates, directions and a reminder on Telegram
export default function TelegramUpdates({ kind, id }: { kind: "booking" | "stay"; id: string }) {
  const [ready, setReady] = useState(false);
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    botName().then((b) => setReady(Boolean(b)));
  }, []);

  if (!ready) return null;

  async function connect() {
    setError("");
    const err = await openTelegram(kind, { target: id });
    if (err) setError(err);
    else setOpened(true);
  }

  return (
    <div className="mt-5 rounded-3xl border border-line p-5 flex items-center gap-4">
      <div className="text-3xl">📲</div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold">Get updates on Telegram</p>
        <p className="text-sm text-muted">
          {opened
            ? "Tap Start in Telegram. You'll get the host's answer, directions and a reminder there."
            : "The moment the host answers, plus directions and the host's number. No app download."}
        </p>
        {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
      </div>
      <button
        onClick={connect}
        className="shrink-0 rounded-xl bg-[#229ED9] hover:bg-[#1b8cc2] text-white font-semibold px-4 py-2.5 text-sm transition"
      >
        {opened ? "Open again" : "Connect"}
      </button>
    </div>
  );
}
