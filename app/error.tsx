"use client";

import Link from "next/link";

// Shown if a page crashes, so guests can retry instead of seeing a blank screen
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="max-w-md mx-auto px-5 py-20 w-full text-center">
      <div className="text-5xl">🛠️</div>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">Something went wrong</h1>
      <p className="mt-2 text-muted">Please try again. If you were booking, your booking page link still works.</p>
      <div className="mt-8 flex flex-col gap-3">
        <button onClick={reset} className="bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition">
          Try again
        </button>
        <Link href="/" className="rounded-xl border border-gray-300 px-5 py-3 font-semibold hover:bg-gray-50">
          Go to home
        </Link>
      </div>
    </main>
  );
}
