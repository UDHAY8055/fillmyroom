import { supabase } from "@/lib/supabase";

const FN = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/telegram`;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

let botPromise: Promise<string | null> | null = null;

// The bot's @username (null if the bot isn't set up yet)
export function botName(): Promise<string | null> {
  if (!botPromise) {
    botPromise = fetch(FN, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: KEY, Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({ action: "bot" }),
    })
      .then((r) => r.json())
      .then((d) => (d.configured ? (d.username as string) : null))
      .catch(() => null);
  }
  return botPromise;
}

type LinkKind = "host" | "booking" | "stay" | "alert";

// Makes a one-time link and opens the bot in Telegram. Returns an error message, or "" on success.
export async function openTelegram(kind: LinkKind, opts: { target?: string; town?: string; maxPrice?: number } = {}) {
  // Open the tab right away (inside the click) so popup blockers allow it
  const win = typeof window !== "undefined" ? window.open("", "_blank") : null;
  try {
    const [bot, code] = await Promise.all([
      botName(),
      supabase.rpc("create_tg_code", {
        p_kind: kind,
        p_target: opts.target ?? null,
        p_town: opts.town ?? null,
        p_max_price: opts.maxPrice ?? null,
      }),
    ]);
    if (!bot) throw new Error("Telegram updates aren't available right now.");
    if (code.error) throw new Error(code.error.message);
    const url = `https://t.me/${bot}?start=${code.data}`;
    if (win) win.location.href = url;
    else window.location.href = url;
    return "";
  } catch (e) {
    win?.close();
    return (e as Error).message || "Could not open Telegram.";
  }
}
