export default function Loading() {
  return (
    <main className="min-h-screen w-full max-w-md mx-auto p-6 flex flex-col gap-4">
      <h1 className="text-2xl font-bold text-gray-300">Loading room…</h1>
      <div className="h-40 rounded-2xl bg-gray-100 animate-pulse" />
      <div className="h-64 rounded-2xl bg-gray-100 animate-pulse" />
    </main>
  );
}