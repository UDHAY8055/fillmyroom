"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { COORDS } from "@/lib/geo";
import { addTiles, loadLeaflet, type Leaflet } from "@/lib/leaflet";

// Owner drops a pin on their exact spot; guests then see it on maps
export default function LocationPicker({
  propertyId,
  town,
  lat,
  lng,
  onSaved,
}: {
  propertyId: string;
  town: string;
  lat?: number | null;
  lng?: number | null;
  onSaved: (lat: number, lng: number) => void;
}) {
  const hasPin = typeof lat === "number" && typeof lng === "number";
  const box = useRef<HTMLDivElement>(null);
  const marker = useRef<Leaflet>(null);
  const map = useRef<Leaflet>(null);
  const [spot, setSpot] = useState<[number, number] | null>(hasPin ? [lat!, lng!] : null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [failed, setFailed] = useState(false);
  const changed = spot !== null && (!hasPin || spot[0] !== lat || spot[1] !== lng);

  useEffect(() => {
    let cancelled = false;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !box.current || map.current) return;
        const start: [number, number] = hasPin ? [lat!, lng!] : COORDS[town] ?? [30.9, 76.9];
        const m = L.map(box.current, { scrollWheelZoom: false }).setView(start, hasPin ? 16 : 13);
        addTiles(L, m);
        const place = (at: [number, number]) => {
          if (!marker.current) {
            marker.current = L.marker(at, { draggable: true }).addTo(m);
            marker.current.on("dragend", () => {
              const p = marker.current.getLatLng();
              setSpot([+p.lat.toFixed(6), +p.lng.toFixed(6)]);
            });
          } else marker.current.setLatLng(at);
          setSpot([+at[0].toFixed(6), +at[1].toFixed(6)]);
        };
        if (hasPin) place(start);
        m.on("click", (e: Leaflet) => place([e.latlng.lat, e.latlng.lng]));
        map.current = m;
        // expose for the "use my location" button
        (box.current as unknown as { place?: (a: [number, number]) => void }).place = (a) => {
          place(a);
          m.setView(a, 16);
        };
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId]);

  function useMyLocation() {
    setMsg("");
    if (!("geolocation" in navigator)) return setMsg("Your browser can't share location.");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const at: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        (box.current as unknown as { place?: (a: [number, number]) => void })?.place?.(at);
      },
      () => setMsg("Location is off. Tap the map at your place instead."),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }

  async function save() {
    if (!spot) return;
    setSaving(true);
    setMsg("");
    const { error } = await supabase.from("properties").update({ lat: spot[0], lng: spot[1] }).eq("id", propertyId);
    setSaving(false);
    if (error) setMsg(error.message.includes("latlng") ? "That spot is outside India. Pick your place on the map." : error.message);
    else {
      onSaved(spot[0], spot[1]);
      setMsg("Saved. Guests now see your exact spot on the map.");
    }
  }

  return (
    <section className="rounded-3xl border border-line p-5">
      <h3 className="text-lg font-semibold">Location on map</h3>
      <p className="mt-1 text-sm text-muted">
        {hasPin
          ? "Drag the pin if it's not exactly at your entrance."
          : "Tap the map where your place is (or use your current location if you're there). Until then guests see an approximate spot."}
      </p>
      <div className="relative mt-4 h-72 rounded-2xl overflow-hidden bg-[#EEF0F2] isolate">
        <div ref={box} className="absolute inset-0" />
        {failed && <p className="absolute inset-0 grid place-items-center text-sm text-muted">Map couldn&apos;t load.</p>}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={useMyLocation}
          className="rounded-full border border-gray-300 px-4 py-2 text-sm font-semibold hover:border-ink"
        >
          📍 Use my current location
        </button>
        <button
          type="button"
          onClick={save}
          disabled={!changed || saving}
          className="rounded-full bg-clay px-5 py-2 text-sm font-semibold text-white hover:bg-clay-dark disabled:opacity-40"
        >
          {saving ? "Saving…" : "Save location"}
        </button>
        {spot && <span className="text-xs text-muted">{spot[0].toFixed(4)}, {spot[1].toFixed(4)}</span>}
      </div>
      {msg && <p className={`mt-3 text-sm ${msg.startsWith("Saved") ? "text-green-700" : "text-red-600"}`}>{msg}</p>}
    </section>
  );
}
