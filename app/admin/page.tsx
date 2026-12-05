"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { nightDate } from "@/lib/night";
import { rupees, typeStyle } from "@/lib/listing";

type Property = {
  id: string;
  name: string;
  property_type: string;
  town: string;
  address: string;
  normal_price: number;
  max_guests: number;
  photos: string[];
  approved: boolean;
  created_at: string;
};

type Stats = { live: number; pendingReq: number; confirmed: number; places: number };

// Admin: approve new places, hide bad ones, see tonight at a glance
export default function AdminPage() {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [tab, setTab] = useState<"pending" | "live">("pending");
  const [props, setProps] = useState<Property[] | null>(null);
  const [phones, setPhones] = useState<Map<string, string>>(new Map());
  const [stats, setStats] = useState<Stats | null>(null);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("properties")
      .select("id, name, property_type, town, address, normal_price, max_guests, photos, approved, created_at")
      .order("created_at", { ascending: false })
      .limit(500);
    const list = (data ?? []) as Property[];
    setProps(list);

    const { data: contacts } = await supabase.from("property_contacts").select("property_id, phone");
    setPhones(new Map((contacts ?? []).map((c: { property_id: string; phone: string }) => [c.property_id, c.phone])));

    const night = nightDate();
    const { data: offers } = await supabase
      .from("tonight_offers")
      .select("id, rooms_left")
      .eq("offer_date", night);
    const offerIds = (offers ?? []).map((o: { id: string }) => o.id);
    let pendingReq = 0;
    let confirmed = 0;
    if (offerIds.length) {
      const { data: bookings } = await supabase.from("bookings").select("status").in("offer_id", offerIds);
      (bookings ?? []).forEach((b: { status: string }) => {
        if (b.status === "pending") pendingReq++;
        if (b.status === "confirmed") confirmed++;
      });
    }
    setStats({
      live: (offers ?? []).filter((o: { rooms_left: number }) => o.rooms_left > 0).length,
      pendingReq,
      confirmed,
      places: list.filter((p) => p.approved).length,
    });
  }, []);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        router.push("/owner/login");
        return;
      }
      const { data: ok } = await supabase.rpc("is_admin");
      setAllowed(!!ok);
      if (ok) load();
    });
  }, [router, load]);

  async function setApproved(p: Property, approved: boolean) {
    if (!approved && !window.confirm(`Hide "${p.name}" from travellers?`)) return;
    setBusy(p.id);
    await supabase.from("properties").update({ approved }).eq("id", p.id);
    setBusy("");
    load();
  }

  if (allowed === null) {
    return <main className="max-w-5xl mx-auto px-5 py-10 w-full text-muted">Checking access…</main>;
  }

  if (!allowed) {
    return (
      <main className="max-w-xl mx-auto px-5 py-16 w-full text-center">
        <div className="text-4xl">🔒</div>
        <h1 className="mt-3 text-2xl font-bold">Admins only</h1>
        <p className="mt-1 text-muted">This page is for the FillMyRoom team.</p>
        <Link href="/" className="inline-block mt-6 font-semibold underline">
          Back to home
        </Link>
      </main>
    );
  }

  const pending = props?.filter((p) => !p.approved) ?? [];
  const live = props?.filter((p) => p.approved) ?? [];
  const shown = tab === "pending" ? pending : live;

  return (
    <main className="max-w-5xl mx-auto px-5 py-8 w-full">
      <h1 className="text-3xl font-bold tracking-tight">Admin</h1>

      {stats && (
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { n: stats.places, label: "Approved places" },
            { n: stats.live, label: "Live offers tonight" },
            { n: stats.pendingReq, label: "Requests waiting" },
            { n: stats.confirmed, label: "Confirmed tonight" },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border border-line p-4">
              <p className="text-3xl font-bold">{s.n}</p>
              <p className="text-sm text-muted">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      <div className="mt-8 flex gap-6 border-b border-line">
        {(["pending", "live"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`pb-3 text-sm font-semibold border-b-2 -mb-px ${
              tab === t ? "border-ink" : "border-transparent text-muted"
            }`}
          >
            {t === "pending" ? `Waiting for approval (${pending.length})` : `Approved (${live.length})`}
          </button>
        ))}
      </div>

      {props !== null && shown.length === 0 && (
        <p className="mt-8 text-muted">{tab === "pending" ? "Nothing to approve 🎉" : "No approved places yet."}</p>
      )}

      <div className="mt-6 space-y-4">
        {shown.map((p) => {
          const s = typeStyle(p.property_type);
          return (
            <div key={p.id} className="rounded-3xl border border-line p-4 flex flex-col sm:flex-row gap-4">
              <div className="flex gap-2 overflow-x-auto sm:w-72 shrink-0">
                {(p.photos ?? []).length > 0 ? (
                  p.photos.slice(0, 3).map((url) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={url} src={url} alt="" className="w-24 h-24 rounded-xl object-cover shrink-0" />
                  ))
                ) : (
                  <div
                    className="w-24 h-24 rounded-xl grid place-items-center text-3xl shrink-0"
                    style={{ backgroundImage: `linear-gradient(135deg, ${s.from}, ${s.to})` }}
                  >
                    {s.emoji}
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-clay">{s.label}</p>
                <h2 className="text-lg font-semibold">{p.name}</h2>
                <p className="text-sm text-muted">
                  {p.town} · {p.address}
                </p>
                <p className="text-sm text-muted">
                  {rupees(p.normal_price)} / night · up to {p.max_guests} guests · {(p.photos ?? []).length} photos
                </p>
                {phones.get(p.id) && (
                  <a href={`tel:${phones.get(p.id)}`} className="text-sm font-semibold underline">
                    📞 {phones.get(p.id)}
                  </a>
                )}
              </div>
              <div className="flex sm:flex-col gap-2 shrink-0">
                {p.approved ? (
                  <>
                    <Link href={`/stay/${p.id}`} className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold text-center hover:bg-gray-50">
                      View
                    </Link>
                    <button
                      onClick={() => setApproved(p, false)}
                      disabled={busy === p.id}
                      className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50"
                    >
                      Hide
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => setApproved(p, true)}
                    disabled={busy === p.id}
                    className="rounded-xl bg-clay hover:bg-clay-dark text-white px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
                  >
                    Approve
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
