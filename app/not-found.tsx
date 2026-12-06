import Link from "next/link";

export default function NotFound() {
  return (
    <main className="max-w-md mx-auto px-5 py-20 w-full text-center">
      <div className="text-5xl">🧭</div>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">We couldn&apos;t find that page</h1>
      <p className="mt-2 text-muted">The link may be old, or the place may have moved. Let&apos;s get you to a bed for tonight.</p>
      <div className="mt-8 flex flex-col gap-3">
        <Link href="/" className="bg-clay hover:bg-clay-dark text-white font-semibold rounded-xl px-5 py-3 transition">
          Search tonight&apos;s rooms
        </Link>
        <Link href="/destinations" className="rounded-xl border border-gray-300 px-5 py-3 font-semibold hover:bg-gray-50">
          Browse all destinations
        </Link>
      </div>
    </main>
  );
}
