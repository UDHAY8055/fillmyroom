"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

// Opened from the "reset password" email: choose a new password
export default function ResetPassword() {
  const router = useRouter();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // The link signs the host in for this one step (the token is read from the address automatically)
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
      else setTimeout(() => setReady((r) => r ?? false), 2500);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(error.message);
    router.replace("/owner");
  }

  return (
    <main className="w-full px-5 py-12">
      <div className="max-w-md mx-auto rounded-3xl border border-line shadow-[0_6px_20px_rgba(0,0,0,0.08)] p-6">
        <h1 className="text-xl font-semibold">Choose a new password</h1>
        {ready === null && <p className="mt-3 text-sm text-muted">Checking your link…</p>}
        {ready === false && (
          <p className="mt-3 text-sm">
            This link has expired or was already used.{" "}
            <Link href="/owner/login" className="font-semibold underline">
              Ask for a new one
            </Link>
            .
          </p>
        )}
        {ready && (
          <form onSubmit={save} className="mt-4 space-y-4">
            <label className="block rounded-xl border border-gray-400 px-4 py-2">
              <span className="block text-[11px] font-bold uppercase tracking-wide">New password</span>
              <span className="flex items-center gap-2">
                <input
                  required
                  minLength={6}
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full outline-none text-sm py-1 bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  className="shrink-0 text-sm font-semibold underline"
                  aria-label={show ? "Hide password" : "Show password"}
                >
                  {show ? "Hide" : "Show"}
                </button>
              </span>
            </label>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              disabled={busy}
              className="w-full bg-clay hover:bg-clay-dark disabled:opacity-60 text-white font-semibold rounded-xl py-3.5 transition"
            >
              {busy ? "Saving…" : "Save new password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
