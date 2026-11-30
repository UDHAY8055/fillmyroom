import { Suspense } from "react";
import { createClient } from "@supabase/supabase-js";

// This small part talks to the database (live data)
async function TonightCount() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );

  const { count, error } = await supabase
    .from("tonight_offers")
    .select("*", { count: "exact", head: true });

  return (
    <p className="text-sm text-gray-500">
      {error
        ? `Database problem: ${error.message}`
        : `Database connected ✅ · ${count ?? 0} rooms posted tonight`}
    </p>
  );
}

// The page itself shows instantly; the live part loads inside Suspense
export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-5xl font-bold">FillMyRoom</h1>
      <p className="text-xl text-gray-600">
        Room still empty tonight? Fill it at half price.
      </p>
      <Suspense fallback={<p className="text-sm text-gray-400">Checking tonight’s rooms…</p>}>
        <TonightCount />
      </Suspense>
    </main>
  );
}