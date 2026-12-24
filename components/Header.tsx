"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { findPlace } from "@/lib/places";
import { CATEGORIES, CATEGORY_EVENT, saveCategory } from "@/lib/categories";
import { OPEN_SEARCH_EVENT, openSearch } from "@/lib/search";
import SearchBar from "@/components/SearchBar";
import { fmtRange, isDay } from "@/lib/dates";

const searchIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
);

export default function Header() {
  const router = useRouter();
  const path = usePathname() ?? "/";
  const params = useSearchParams();
  const isHome = path === "/";
  const [email, setEmail] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [category, setCategory] = useState("all");
  const menuRef = useRef<HTMLDivElement>(null);

  // Signed-in user (+ admin?)
  useEffect(() => {
    const check = async (mail: string | null) => {
      setEmail(mail);
      if (!mail) return setAdmin(false);
      const { data } = await supabase.rpc("is_admin");
      setAdmin(!!data);
    };
    supabase.auth.getUser().then(({ data }) => check(data.user?.email ?? null));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      check(session?.user?.email ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Scroll position (home: tabs at top, compact search pill after scrolling)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 140);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Other parts of the site can open the search
  useEffect(() => {
    const open = () => setSearchOpen(true);
    window.addEventListener(OPEN_SEARCH_EVENT, open);
    return () => window.removeEventListener(OPEN_SEARCH_EVENT, open);
  }, []);

  // New page: close things, reset tabs
  useEffect(() => {
    setSearchOpen(false);
    setMenuOpen(false);
    setCategory("all");
    saveCategory("all"); // the category only carries into the search made right after picking it
  }, [path]);

  useEffect(() => {
    function close(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function pickCategory(v: string) {
    setCategory(v);
    saveCategory(v);
    try {
      window.dispatchEvent(new CustomEvent(CATEGORY_EVENT, { detail: v }));
    } catch {}
  }

  async function logOut() {
    setMenuOpen(false);
    await supabase.auth.signOut();
    router.push("/");
  }

  const townSlug = path.startsWith("/tonight/") || path.startsWith("/stays/") ? path.split("/")[2] : null;
  const currentPlace = townSlug ? findPlace(townSlug) ?? null : null;
  const ci = params?.get("checkin");
  const co = params?.get("checkout");
  const range = path.startsWith("/stays/") && isDay(ci) && isDay(co) ? { start: ci, end: co } : null;
  const guestsParam = Number(params?.get("guests")) || 0;
  const searchProps = {
    initialPlace: currentPlace,
    initialMode: range ? ("dates" as const) : ("tonight" as const),
    initialRange: range,
    initialGuests: { adults: guestsParam, children: 0, infants: 0, pets: params?.get("pets") === "1" ? 1 : 0 },
  };
  const showTabs = isHome && !scrolled && !searchOpen;
  const item = "flex items-center gap-3 px-5 py-3 text-sm hover:bg-gray-50";

  return (
    <>
      <header className={`sticky top-0 z-40 bg-white ${showTabs ? "" : "border-b border-line"}`}>
        <div className="max-w-[1760px] mx-auto px-5 sm:px-10 h-[72px] sm:h-[88px] flex items-center justify-between gap-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 shrink-0" aria-label="FillMyRoom home">
            <span className="w-9 h-9 rounded-xl bg-clay text-white grid place-items-center text-lg">🌙</span>
            <span className="hidden lg:block text-[22px] font-bold tracking-tight text-clay">fillmyroom</span>
          </Link>

          {/* Centre: tabs (home top) or compact search pill */}
          <div className="flex-1 flex justify-center min-w-0">
            {showTabs ? (
              <nav className="hidden md:flex items-end gap-8 h-full">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.value}
                    onClick={() => pickCategory(c.value)}
                    className={`flex items-center gap-2 pb-2 pt-1 border-b-[3px] transition ${
                      category === c.value ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink hover:border-gray-200"
                    }`}
                  >
                    <span className="text-3xl leading-none">{c.emoji}</span>
                    <span className="text-[15px] font-semibold">{c.label}</span>
                  </button>
                ))}
              </nav>
            ) : (
              <button
                onClick={openSearch}
                className="hidden md:flex items-center rounded-full border border-line shadow-[0_2px_10px_rgba(0,0,0,0.08)] hover:shadow-[0_4px_14px_rgba(0,0,0,0.12)] transition pl-6 pr-2 py-2 text-sm font-semibold"
              >
                <span className="text-lg mr-2">🏡</span>
                <span className="truncate max-w-[180px]">{currentPlace ? currentPlace.name : "Anywhere"}</span>
                <span className="mx-4 h-6 w-px bg-line" />
                <span>{range ? fmtRange(range.start, range.end) : "Tonight"}</span>
                <span className="mx-4 h-6 w-px bg-line" />
                <span className={guestsParam ? "" : "font-normal text-muted"}>
                  {guestsParam ? `${guestsParam} guest${guestsParam > 1 ? "s" : ""}` : "Add guests"}
                </span>
                <span className="ml-3 w-9 h-9 rounded-full bg-clay text-white grid place-items-center">{searchIcon}</span>
              </button>
            )}

            {/* Phone: one big pill */}
            <button
              onClick={openSearch}
              className="md:hidden w-full flex items-center justify-center gap-2 rounded-full border border-line shadow-[0_3px_12px_rgba(0,0,0,0.10)] py-3 text-sm font-semibold"
            >
              {searchIcon}
              {currentPlace ? `${currentPlace.name} · ${range ? fmtRange(range.start, range.end) : "Tonight"}` : "Where to tonight?"}
            </button>
          </div>

          {/* Right */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={email ? "/owner" : "/host"}
              className="hidden lg:block text-[15px] font-semibold rounded-full px-4 py-3 hover:bg-gray-100"
            >
              {email ? "Host dashboard" : "Become a host"}
            </Link>

            <div ref={menuRef} className="relative">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setMenuOpen(!menuOpen)}
                  aria-label="Account"
                  className={`hidden sm:grid w-11 h-11 rounded-full place-items-center text-sm font-bold ${
                    email ? "bg-clay text-white" : "bg-gray-100 text-muted"
                  }`}
                >
                  {email ? (
                    email.charAt(0).toUpperCase()
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                      <circle cx="12" cy="8" r="4.5" />
                      <path d="M3.5 21c1.2-4.4 4.6-6.5 8.5-6.5s7.3 2.1 8.5 6.5z" />
                    </svg>
                  )}
                </button>
                <button
                  onClick={() => setMenuOpen(!menuOpen)}
                  aria-label="Menu"
                  aria-expanded={menuOpen}
                  className="w-11 h-11 rounded-full bg-gray-100 hover:bg-gray-200 grid place-items-center"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <path d="M4 7h16M4 12h16M4 17h16" />
                  </svg>
                </button>
              </div>

              {menuOpen && (
                <div
                  onClick={() => setMenuOpen(false)}
                  className="absolute right-0 top-full mt-2 w-72 bg-white rounded-2xl shadow-[0_8px_28px_rgba(0,0,0,0.18)] py-2 z-50"
                >
                  <Link href="/saved" className={item}>
                    <span className="text-lg">♡</span> Saved
                  </Link>
                  <Link href="/trips" className={item}>
                    <span className="text-lg">🧳</span> Trips
                  </Link>
                  {email && (
                    <Link href="/owner" className={item}>
                      <span className="text-lg">🏡</span> Host dashboard
                    </Link>
                  )}
                  {admin && (
                    <Link href="/admin" className={`${item} text-clay font-semibold`}>
                      <span className="text-lg">🛡️</span> Admin · approve places
                    </Link>
                  )}
                  <Link href="/destinations" className={item}>
                    <span className="text-lg">🗺️</span> All destinations
                  </Link>
                  <Link href="/help" className={item}>
                    <span className="text-lg">❓</span> Help Centre
                  </Link>

                  {!email && (
                    <>
                      <div className="my-2 mx-5 border-t border-line" />
                      <Link href="/host" className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-gray-50">
                        <span>
                          <span className="block text-sm font-semibold">Become a host</span>
                          <span className="block text-xs text-muted">
                            Room empty tonight? Post it in 2 minutes and earn something.
                          </span>
                        </span>
                        <span className="text-3xl">🏡</span>
                      </Link>
                    </>
                  )}

                  <div className="my-2 mx-5 border-t border-line" />
                  {email ? (
                    <button onClick={logOut} className={`${item} w-full text-left`}>
                      Log out
                    </button>
                  ) : (
                    <>
                      <Link href="/owner/login" className={`${item} font-semibold`}>
                        Log in
                      </Link>
                      <Link href="/owner/login?mode=signup" className={item}>
                        Sign up
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Expanded search (from the compact pill) */}
        {searchOpen && (
          <div className="hidden md:block bg-white border-b border-line pb-8 pt-2 px-10">
            <SearchBar {...searchProps} startOpen="where" onSearched={() => setSearchOpen(false)} />
          </div>
        )}
      </header>

      {searchOpen && (
        <>
          {/* Dim the page behind (desktop) */}
          <div className="hidden md:block fixed inset-0 z-30 bg-black/25" onClick={() => setSearchOpen(false)} />
          {/* Full-screen search (phone) */}
          <div className="md:hidden fixed inset-0 z-50 bg-[#F7F7F7] overflow-y-auto p-4">
            <button
              onClick={() => setSearchOpen(false)}
              aria-label="Close search"
              className="mb-3 w-9 h-9 rounded-full border border-gray-300 bg-white grid place-items-center text-xl"
            >
              ×
            </button>
            <SearchBar {...searchProps} layout="stack" onSearched={() => setSearchOpen(false)} />
          </div>
        </>
      )}
    </>
  );
}
