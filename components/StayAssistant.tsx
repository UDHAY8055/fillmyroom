"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

type Card = {
  id: string;
  name: string;
  town: string;
  type: string;
  photo: string | null;
  priceLabel: string;
  note: string;
  href: string;
  rating: number | null;
  reviews: number;
};
type Msg = { role: "user" | "assistant"; text: string; results?: Card[]; link?: string | null };
type Saved = { messages: Msg[]; state: Record<string, unknown> | null };

const KEY = "fmr_assistant";
const GREETING: Msg = {
  role: "assistant",
  text: "Hi! I'm your FillMyRoom assistant. Tell me where you're headed, when, how many people and your budget, and I'll find you a room. Late arrivals welcome 🌙",
};
const SUGGESTIONS = [
  "Room in Manali tonight under ₹1,500",
  "Reaching Rishikesh late, 2 people",
  "Villa in Shimla this weekend for 6",
  "How do I pay?",
];
// Pages where travellers search and browse (not checkout, booking status or host pages)
const SHOW_ON = ["/tonight/", "/stays/", "/destinations", "/saved", "/trips", "/help", "/about"];
const TYPE: Record<string, string> = { room: "Room", homestay: "Homestay", farmhouse: "Farmhouse", villa: "Villa" };

// "Ask FillMyRoom": floating AI chat that finds real stays
export default function StayAssistant() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([GREETING]);
  const [state, setState] = useState<Record<string, unknown> | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // Restore this tab's chat
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Saved | null;
      if (s?.messages?.length) {
        setMessages(s.messages);
        setState(s.state);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ messages: messages.slice(-30), state }));
    } catch {}
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages, state, busy]);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const visible = pathname === "/" || SHOW_ON.some((p) => pathname.startsWith(p));
  if (!visible) return null;

  async function send(raw: string) {
    const q = raw.trim();
    if (!q || busy) return;
    const next = [...messages, { role: "user" as const, text: q }];
    setMessages(next);
    setText("");
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("stay-assistant", {
        body: {
          messages: next.filter((m) => m !== GREETING).map((m) => ({ role: m.role, text: m.text })),
          state,
        },
      });
      if (error || !data?.reply) throw error ?? new Error("no reply");
      setMessages((m) => [...m, { role: "assistant", text: data.reply, results: data.results ?? [], link: data.link ?? null }]);
      setState(data.state ?? null);
    } catch {
      setMessages((m) => [
        ...m,
        { role: "assistant", text: "Sorry, I couldn't reach the server. Please check your connection and try again." },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setMessages([GREETING]);
    setState(null);
    try {
      sessionStorage.removeItem(KEY);
    } catch {}
  }

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed z-40 right-4 bottom-24 md:right-6 md:bottom-6 flex items-center gap-2 rounded-full bg-ink text-white pl-4 pr-5 py-3 shadow-xl hover:scale-105 transition"
          aria-label="Ask FillMyRoom, AI stay assistant"
        >
          <span className="text-lg leading-none">✨</span>
          <span className="text-sm font-semibold">Ask FillMyRoom</span>
        </button>
      )}

      {open && (
        <div className="fixed z-50 inset-0 md:inset-auto md:right-6 md:bottom-6 md:w-[400px] md:h-[620px] md:max-h-[calc(100vh-48px)] flex flex-col bg-white md:rounded-3xl shadow-2xl border border-line overflow-hidden">
          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-line">
            <span className="h-9 w-9 shrink-0 rounded-full bg-clay text-white grid place-items-center">✨</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-tight">Ask FillMyRoom</p>
              <p className="text-xs text-muted">AI stay assistant · finds real rooms</p>
            </div>
            <button onClick={reset} className="rounded-full px-3 py-1.5 text-xs font-semibold hover:bg-gray-100" title="Start a new chat">
              New chat
            </button>
            <button onClick={() => setOpen(false)} aria-label="Close" className="h-8 w-8 rounded-full hover:bg-gray-100">
              ✕
            </button>
          </div>

          {/* Messages */}
          <div ref={list} className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[#FAFAFA]">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[15px] leading-snug ${
                    m.role === "user" ? "bg-ink text-white rounded-br-md" : "bg-white border border-line rounded-bl-md"
                  }`}
                >
                  {m.text}
                </div>
                {!!m.results?.length && (
                  <div className="mt-2 space-y-2">
                    {m.results.map((c) => (
                      <Link
                        key={c.id + c.href}
                        href={c.href}
                        onClick={() => window.innerWidth < 768 && setOpen(false)}
                        className="flex gap-3 rounded-2xl bg-white border border-line p-2 pr-3 hover:shadow-md transition"
                      >
                        {c.photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.photo} alt="" className="h-[72px] w-[72px] shrink-0 rounded-xl object-cover" />
                        ) : (
                          <span className="h-[72px] w-[72px] shrink-0 rounded-xl bg-gray-100" />
                        )}
                        <span className="min-w-0 py-0.5">
                          <span className="block font-semibold text-sm truncate">{c.name}</span>
                          <span className="block text-xs text-muted truncate">
                            {TYPE[c.type] ?? "Stay"} · {c.town}
                            {c.rating ? ` · ★ ${c.rating.toFixed(1)}` : ""}
                          </span>
                          <span className="mt-1 block text-sm font-semibold text-clay-dark">{c.priceLabel}</span>
                          <span className="block text-xs text-muted truncate">{c.note}</span>
                        </span>
                      </Link>
                    ))}
                    {m.link && (
                      <Link
                        href={m.link}
                        onClick={() => window.innerWidth < 768 && setOpen(false)}
                        className="inline-block text-sm font-semibold underline underline-offset-4 px-1"
                      >
                        See all on the map →
                      </Link>
                    )}
                  </div>
                )}
              </div>
            ))}

            {busy && (
              <div className="inline-flex gap-1 rounded-2xl bg-white border border-line px-4 py-3" aria-label="Thinking">
                <span className="h-2 w-2 rounded-full bg-gray-400 animate-bounce" />
                <span className="h-2 w-2 rounded-full bg-gray-400 animate-bounce [animation-delay:150ms]" />
                <span className="h-2 w-2 rounded-full bg-gray-400 animate-bounce [animation-delay:300ms]" />
              </div>
            )}

            {messages.length === 1 && !busy && (
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="rounded-full border border-gray-300 bg-white px-3 py-1.5 text-sm hover:border-ink"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
            className="flex items-center gap-2 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          >
            <input
              ref={input}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              placeholder="e.g. Kasol tonight, 3 friends, under ₹1,200"
              className="flex-1 rounded-full border border-gray-300 px-4 py-3 text-[15px] outline-none focus:border-ink"
            />
            <button
              disabled={busy || !text.trim()}
              aria-label="Send"
              className="h-11 w-11 shrink-0 rounded-full bg-clay text-white grid place-items-center hover:bg-clay-dark disabled:opacity-40"
            >
              ➤
            </button>
          </form>
          <p className="px-4 pb-2 -mt-1 text-[11px] text-muted text-center">AI can make mistakes. Check details on the listing before booking.</p>
        </div>
      )}
    </>
  );
}
