export default function Loading() {
  return (
    <main className="min-h-screen w-full max-w-3xl mx-auto p-6 flex flex-col gap-4">
      <p className="text-sm text-gray-400">← FillMyRoom</p>
      <h1 className="text-3xl font-bold text-gray-300">Finding tonight’s rooms… 🌙</h1>
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="h-56 rounded-2xl bg-gray-100 animate-pulse" />
        <div className="h-56 rounded-2xl bg-gray-100 animate-pulse" />
      </div>
    </main>
  );
}