"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Header() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [admin, setAdmin] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const check = async (mail: string | null) => {
      setEmail(mail);
      if (!mail) return setAdmin(false);
      const { data } = await supabase.rpc("is_admin");
      setAdmin(!!data);
    };
    supabase.auth.getUser().then(({ data }) => check(data.user?.email ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      check(session?.user?.email ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    function close(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  async function logOut() {
    setOpen(false);
    await supabase.auth.signOut();
    router.push("/");
  }

  const item = "block px-4 py-2.5 text-sm hover:bg-gray-50";

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-line">
      <div className="max-w-7xl mx-auto px-5 h-16 sm:h-20 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2" aria-label="FillMyRoom home">
          <span className="w-8 h-8 rounded-lg bg-clay text-white grid place-items-center text-base">🌙</span>
          <span className="text-xl font-bold tracking-tight text-clay">fillmyroom</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href={email ? "/owner" : "/host"}
            className="hidden sm:block text-sm font-semibold rounded-full px-4 py-2.5 hover:bg-gray-100"
          >
            {email ? "Host dashboard" : "Post your room"}
          </Link>

          <div ref={menuRef} className="relative">
            <button
              onClick={() => setOpen(!open)}
              aria-label="Menu"
              aria-expanded={open}
              className="flex items-center gap-3 rounded-full border border-gray-300 pl-3.5 pr-1.5 py-1.5 hover:shadow-md transition"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M3 6h18M3 12h18M3 18h18" />
              </svg>
              <span
                className={`w-8 h-8 rounded-full grid place-items-center text-sm font-bold ${
                  email ? "bg-clay text-white" : "bg-gray-500 text-white"
                }`}
              >
                {email ? email.charAt(0).toUpperCase() : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                    <circle cx="12" cy="8" r="4.5" />
                    <path d="M3.5 21c1.2-4.4 4.6-6.5 8.5-6.5s7.3 2.1 8.5 6.5z" />
                  </svg>
                )}
              </span>
            </button>

            {open && (
              <div
                onClick={() => setOpen(false)}
                className="absolute right-0 top-full mt-2 w-64 bg-white rounded-2xl border border-line shadow-[0_8px_28px_rgba(0,0,0,0.15)] py-2 z-50"
              >
                {email ? (
                  <>
                    <p className="px-4 py-2 text-xs text-muted truncate">{email}</p>
                    <Link href="/owner" className={`${item} font-semibold`}>Host dashboard</Link>
                    {admin && (
                      <Link href="/admin" className={`${item} font-semibold text-clay`}>Admin · approve places</Link>
                    )}
                  </>
                ) : (
                  <>
                    <Link href="/owner/login" className={`${item} font-semibold`}>Log in</Link>
                    <Link href="/owner/login?mode=signup" className={item}>Sign up as a host</Link>
                  </>
                )}
                <Link href="/trips" className={item}>Trips</Link>
                <Link href="/saved" className={item}>Saved</Link>
                <div className="my-2 border-t border-line" />
                <Link href="/host" className={item}>Post your room</Link>
                <Link href="/help" className={item}>Help centre</Link>
                {email && (
                  <button onClick={logOut} className={`${item} w-full text-left`}>
                    Log out
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
