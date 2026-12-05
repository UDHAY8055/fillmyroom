"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const inputClass =
  "w-full outline-none text-sm py-1 bg-transparent";

export default function OwnerLogin() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // /owner/login?mode=signup opens straight on "Sign up"
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("mode") === "signup") setMode("signup");
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({ email, password });
      setBusy(false);
      if (error) return setError(error.message);
      if (data.session) router.push("/owner");
      else setMessage("Check your email to confirm your account, then log in.");
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setError(error.message);
      router.push("/owner");
    }
  }

  return (
    <main className="w-full px-5 py-12">
      <div className="max-w-md mx-auto rounded-3xl border border-line shadow-[0_6px_20px_rgba(0,0,0,0.08)]">
        <div className="border-b border-line py-4 text-center font-semibold">
          {mode === "login" ? "Log in" : "Sign up"}
        </div>

        <form onSubmit={submit} className="p-6">
          <h1 className="text-2xl font-bold tracking-tight">
            {mode === "login" ? "Welcome back, host" : "Fill your empty rooms"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {mode === "login"
              ? "Log in to post tonight's room and see requests."
              : "Create an owner account. It takes 1 minute."}
          </p>

          <div className="mt-6 rounded-xl border border-gray-300 overflow-hidden">
            <label className="block px-4 py-2 border-b border-gray-300">
              <span className="block text-[11px] font-bold uppercase tracking-wide">Email</span>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={inputClass}
              />
            </label>
            <label className="block px-4 py-2">
              <span className="block text-[11px] font-bold uppercase tracking-wide">Password</span>
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className={inputClass}
              />
            </label>
          </div>

          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          {message && <p className="mt-3 text-sm text-green-700">{message}</p>}

          <button
            disabled={busy}
            className="mt-5 w-full bg-clay hover:bg-clay-dark disabled:opacity-60 text-white font-semibold rounded-xl py-3.5 transition"
          >
            {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
          </button>

          <p className="mt-5 text-center text-sm text-muted">
            {mode === "login" ? "New to fillmyroom? " : "Already have an account? "}
            <button
              type="button"
              onClick={() => {
                setMode(mode === "login" ? "signup" : "login");
                setError("");
                setMessage("");
              }}
              className="font-semibold text-ink underline"
            >
              {mode === "login" ? "Sign up" : "Log in"}
            </button>
          </p>
        </form>
      </div>
    </main>
  );
}