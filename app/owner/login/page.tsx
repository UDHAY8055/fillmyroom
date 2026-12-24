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
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // /owner/login?mode=signup opens straight on "Sign up"
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("mode") === "signup") setMode("signup");
  }, []);

  // Emails a link to choose a new password
  async function forgotPassword() {
    setError("");
    setMessage("");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Type your email above first, then tap Forgot password.");
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/owner/reset`,
    });
    setBusy(false);
    if (error) return setError(error.message);
    setMessage("If that email has an account, a reset link is on its way. Check your inbox (and spam).");
  }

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
              <span className="flex items-center gap-2">
                <input
                  required
                  type={showPassword ? "text" : "password"}
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowPassword((v) => !v);
                  }}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                  className="shrink-0 p-1 -mr-1 rounded-md text-muted hover:text-ink"
                >
                  {showPassword ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </span>
            </label>
          </div>

          {mode === "login" && (
            <div className="mt-2 text-right">
              <button type="button" onClick={forgotPassword} disabled={busy} className="text-sm font-semibold underline disabled:opacity-50">
                Forgot password?
              </button>
            </div>
          )}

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