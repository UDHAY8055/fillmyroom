"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { todayDate } from "@/lib/night";
import { fmtDay, nightsBetween } from "@/lib/dates";
import { rupees } from "@/lib/listing";

type Res = {
  id: string;
  check_in: string;
  check_out: string;
  guests: number;
  guest_name: string;
  guest_phone: string;
  arrival_time: string;
  status: "awaiting_payment" | "pending" | "confirmed" | "rejected" | "cancelled" | "expired";
  total_price: number;
};

const BADGE = {
  pending: { label: "Waiting", cls: "bg-amber-50 text-amber-700" },
  confirmed: { label: "Confirmed", cls: "bg-green-50 text-green-700" },
  rejected: { label: "Declined", cls: "bg-gray-100 text-muted" },
  cancelled: { label: "Cancelled by guest", cls: "bg-gray-100 text-muted" },
  expired: { label: "Expired (not answered)", cls: "bg-gray-100 text-muted" },
  awaiting_payment: { label: "Not paid", cls: "bg-gray-100 text-muted" },
};

// Owner: requests for future dates (usual price)
export default function FutureRequests({ propertyId, onChange }: { propertyId: string; onChange?: () => void }) {
  const [list, setList] = useState<Res[] | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("reservations")
      .select("id, check_in, check_out, guests, guest_name, guest_phone, arrival_time, status, total_price")
      .eq("property_id", propertyId)
      .gte("check_out", todayDate())
      .order("check_in");
    setList((data ?? []) as Res[]);
  }, [propertyId]);

  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [load]);

  async function answer(r: Res, accept: boolean) {
    setBusy(r.id);
    setMsg("");
    const { data, error } = await supabase.rpc("answer_reservation", { p_id: r.id, p_accept: accept });
    if (error) setMsg(error.message);
    else if (data === "dates_taken") setMsg("Those dates are already booked or blocked, so this request can't be accepted.");
    setBusy("");
    load();
    onChange?.();
  }

  const waiting = list?.filter((r) => r.status === "pending").length ?? 0;

  return (
    <div className="rounded-3xl border border-line shadow-[0_6px_20px_rgba(0,0,0,0.06)] p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Upcoming stays</h2>
          <p className="text-sm text-muted">
            {list === null ? "Loading…" : waiting > 0 ? `${waiting} request${waiting > 1 ? "s" : ""} waiting for you` : "Planned trips at your usual price"}
          </p>
        </div>
        <button onClick={load} className="text-sm font-semibold rounded-full border border-gray-300 px-4 py-2 hover:bg-gray-50">
          ↻ Refresh
        </button>
      </div>
      {msg && <p className="mt-3 text-sm text-red-600">{msg}</p>}
      {list !== null && list.length === 0 && (
        <p className="mt-5 rounded-2xl bg-gray-50 p-6 text-center text-sm text-muted">
          No upcoming requests yet. Travellers can request future dates from your public page.
        </p>
      )}
      <div className="mt-5 space-y-3">
        {list?.map((r) => {
          const b = BADGE[r.status] ?? BADGE.pending;
          const n = nightsBetween(r.check_in, r.check_out);
          return (
            <div key={r.id} className="rounded-2xl border border-line p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold truncate">{r.guest_name}</h3>
                  <p className="text-sm">
                    {fmtDay(r.check_in, true)} → {fmtDay(r.check_out, true)} · {n} night{n > 1 ? "s" : ""}
                  </p>
                  <p className="text-sm text-muted">
                    {r.guests} guest{r.guests > 1 ? "s" : ""} · arriving {r.arrival_time} · {rupees(r.total_price)} at property
                  </p>
                </div>
                <span className={`shrink-0 text-xs font-semibold rounded-full px-3 py-1 ${b.cls}`}>{b.label}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={`tel:${r.guest_phone}`} className="text-sm font-semibold rounded-xl border border-gray-300 px-4 py-2 hover:bg-gray-50">
                  📞 {r.guest_phone}
                </a>
                {r.status === "pending" && (
                  <>
                    <button onClick={() => answer(r, true)} disabled={busy === r.id} className="text-sm font-semibold rounded-xl bg-clay hover:bg-clay-dark disabled:opacity-50 text-white px-4 py-2">
                      Accept
                    </button>
                    <button onClick={() => answer(r, false)} disabled={busy === r.id} className="text-sm font-semibold rounded-xl border border-gray-300 px-4 py-2 hover:bg-gray-50 disabled:opacity-50">
                      Decline
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
