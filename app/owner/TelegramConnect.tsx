"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { botName, openTelegram } from "@/lib/telegram";

// Host: connect Telegram to get requests with Accept/Decline buttons + a morning report
export default function TelegramConnect() {
  const [connected, setConnected] = useState<boolean | null>(null);
  const [bot, setBot] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState("");

  const check = useCallback(async () => {
    const { data } = await supabase.rpc("tg_host_connected");
    setConnected(Boolean(data));
    if (data) setWaiting(false);
  }, []);

  useEffect(() => {
    check();
    botName().then(setBot);
  }, [check]);

  // After tapping Connect, check every few seconds until the host presses Start in Telegram
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(check, 4000);
    const stop = setTimeout(() => setWaiting(false), 180000);
    return () => {
      clearInterval(t);
      clearTimeout(stop);
    };
  }, [waiting, check]);

  async function connect() {
    setError("");
    const err = await openTelegram("host");
    if (err) setError(err);
    else setWaiting(true);
  }

  async function disconnect() {
    if (!window.confirm("Stop Telegram messages for your places?")) return;
    await supabase.rpc("tg_host_disconnect");
    check();
  }

  if (connected === null) return null;

  return (
    <section className="rounded-3xl border border-line p-5 flex flex-col sm:flex-row sm:items-center gap-4">
      <div className="text-3xl">📲</div>
      <div className="flex-1 min-w-0">
        <h3 className="font-semibold">
          Telegram alerts {connected && <span className="ml-1 text-sm font-semibold text-green-700">● Connected</span>}
        </h3>
        <p className="text-sm text-muted">
          {connected
            ? `New paid requests arrive on Telegram${bot ? ` (@${bot})` : ""} with Accept / Decline buttons, plus a report every morning at 8 AM.`
            : "Get every new request on Telegram with Accept / Decline buttons, and a short report every morning. Free."}
        </p>
        {waiting && !connected && (
          <p className="mt-1 text-sm text-amber-700">Waiting… tap <b>Start</b> in Telegram, then come back here.</p>
        )}
        {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
      </div>
      {connected ? (
        <button onClick={disconnect} className="shrink-0 text-sm font-semibold underline">
          Disconnect
        </button>
      ) : (
        <button
          onClick={connect}
          className="shrink-0 rounded-xl bg-[#229ED9] hover:bg-[#1b8cc2] text-white font-semibold px-5 py-3 text-sm transition"
        >
          Connect Telegram
        </button>
      )}
    </section>
  );
}
