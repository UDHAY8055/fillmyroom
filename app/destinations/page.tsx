import type { Metadata } from "next";
import Link from "next/link";
import { REGIONS } from "@/lib/regions";
import { slugify, STATE_COLORS } from "@/lib/places";
import PlaceIcon from "@/components/PlaceIcon";

export const metadata: Metadata = {
  title: "All destinations in North India",
  description:
    "Every district of Himachal Pradesh, Uttarakhand, Jammu & Kashmir, Ladakh, Punjab, Chandigarh, Haryana, Delhi, Uttar Pradesh and Rajasthan, with places to stay tonight.",
};

const total = REGIONS.reduce((n, [, ds]) => n + ds.reduce((m, [, ps]) => m + ps.length, 0), 0);
const districts = REGIONS.reduce((n, [, ds]) => n + ds.length, 0);

// Every state → district → place, like a travel directory
export default function DestinationsPage() {
  return (
    <main className="w-full">
      <div className="max-w-[1760px] mx-auto px-5 sm:px-10 py-8">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">Explore North India</h1>
        <p className="mt-2 text-muted">
          {REGIONS.length} states and territories · {districts} districts · {total} places to stay
        </p>

        {/* Jump to a state */}
        <nav className="sticky top-[72px] sm:top-[88px] z-10 -mx-5 sm:-mx-10 mt-6 bg-white/95 backdrop-blur border-b border-line px-5 sm:px-10 py-3 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {REGIONS.map(([state, ds]) => (
            <a
              key={state}
              href={`#${slugify(state)}`}
              className="shrink-0 whitespace-nowrap rounded-full border border-gray-300 px-4 py-2 text-sm hover:border-ink"
            >
              {state} <span className="text-muted">· {ds.length}</span>
            </a>
          ))}
        </nav>

        {REGIONS.map(([state, ds]) => {
          const [, dark] = STATE_COLORS[state] ?? ["", "#A65A35"];
          const count = ds.reduce((m, [, ps]) => m + ps.length, 0);
          return (
            <section key={state} id={slugify(state)} className="scroll-mt-40 mt-12">
              <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
                <h2 className="text-2xl font-semibold tracking-tight" style={{ color: dark }}>
                  {state}
                </h2>
                <p className="text-sm text-muted shrink-0">
                  {ds.length} district{ds.length > 1 ? "s" : ""} · {count} places
                </p>
              </div>
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {ds.map(([district, places]) => {
                  const [hq] = places;
                  return (
                    <div key={district} className="rounded-2xl border border-line p-4">
                      <Link href={`/tonight/${slugify(hq[0])}`} className="flex items-center gap-3 group">
                        <PlaceIcon place={{ name: hq[0], state }} size={48} />
                        <span className="min-w-0">
                          <span className="block font-semibold group-hover:underline truncate">{district} district</span>
                          <span className="block text-sm text-muted truncate">
                            {places.length} place{places.length > 1 ? "s" : ""} · HQ {hq[0]}
                          </span>
                        </span>
                      </Link>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {places.map(([name]) => (
                          <Link
                            key={name}
                            href={`/tonight/${slugify(name)}`}
                            className="rounded-full bg-[#F7F7F7] px-3 py-1.5 text-sm hover:bg-clay-light hover:text-clay-dark transition"
                          >
                            {name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
